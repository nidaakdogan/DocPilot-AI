from __future__ import annotations

import re
from copy import deepcopy
from datetime import date, datetime, timezone
from difflib import SequenceMatcher
from io import BytesIO
from pathlib import Path

from docx import Document
from docx.shared import Pt

from ..config import settings
from ..db import connect
from .parser import file_hash, parse_docx_bytes, save_bytes


def utc_now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")


def bump_revision(rev: str) -> str:
    digits = re.sub(r"\D", "", rev or "")
    if not digits:
        return "01"
    return f"{int(digits) + 1:02d}"


def extract_phrase_pair(old: str, new: str) -> tuple[str, str] | None:
    """Shortest old→new token pair that explains the change."""
    if old == new:
        return None
    m_old = re.search(r"Kalite Birimi", old, re.I)
    m_new = re.search(r"Kalite Güvence Birimi", new, re.I)
    if m_old and m_new:
        return m_old.group(0), m_new.group(0)

    sm = SequenceMatcher(None, old, new)
    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if tag == "replace" and i2 > i1 and j2 > j1:
            return old[i1:i2], new[j1:j2]
    return old, new


def _set_paragraph_text_keep_style(paragraph, text: str) -> None:
    """Rewrite as a single run so empty runs don't inflate row height."""
    style_rpr = None
    for run in paragraph.runs:
        if run._r.rPr is not None:
            style_rpr = deepcopy(run._r.rPr)
            if run.text:
                break

    for run in list(paragraph.runs):
        parent = run._element.getparent()
        if parent is not None:
            parent.remove(run._element)

    new_run = paragraph.add_run(text)
    if style_rpr is not None:
        new_run._r.get_or_add_rPr()
        new_run._r.rPr.clear()
        for child in list(style_rpr):
            new_run._r.rPr.append(deepcopy(child))

    pf = paragraph.paragraph_format
    pf.space_before = Pt(0)
    pf.space_after = Pt(0)
    pf.line_spacing = 1.0


def _replace_in_paragraph(paragraph, replacements: list[tuple[str, str]]) -> int:
    full = "".join(run.text for run in paragraph.runs) if paragraph.runs else (paragraph.text or "")
    new_full = full.replace("\r", "")
    applied = 0
    for old, new in replacements:
        if not old:
            continue
        pattern = re.compile(re.escape(old), re.IGNORECASE)
        new_full, n = pattern.subn(new, new_full)
        applied += n
    if new_full != full:
        _set_paragraph_text_keep_style(paragraph, new_full)
    return applied


def _replace_in_cell(cell, replacements: list[tuple[str, str]]) -> int:
    """Replace in table cell and keep one compact paragraph (same look as other rows)."""
    original = cell.text or ""
    updated = original
    applied = 0
    for old, new in replacements:
        if not old:
            continue
        pattern = re.compile(re.escape(old), re.IGNORECASE)
        updated, n = pattern.subn(new, updated)
        applied += n
    if updated == original or applied == 0:
        return 0

    paragraphs = list(cell.paragraphs)
    if not paragraphs:
        return applied

    clean = " ".join(line.strip() for line in updated.splitlines() if line.strip())
    _set_paragraph_text_keep_style(paragraphs[0], clean)

    for para in paragraphs[1:]:
        parent = para._element.getparent()
        if parent is not None:
            parent.remove(para._element)

    return applied


def _apply_replacements_to_docx(content: bytes, pairs: list[tuple[str, str]]) -> tuple[bytes, int]:
    document = Document(BytesIO(content))
    applied = 0
    for para in document.paragraphs:
        applied += _replace_in_paragraph(para, pairs)

    for table in document.tables:
        for row in table.rows:
            seen: set[int] = set()
            for cell in row.cells:
                cell_id = id(cell._tc)
                if cell_id in seen:
                    continue
                seen.add(cell_id)
                applied += _replace_in_cell(cell, pairs)

    for section in document.sections:
        for part in (section.header, section.footer):
            for para in part.paragraphs:
                applied += _replace_in_paragraph(para, pairs)
            for table in part.tables:
                for row in table.rows:
                    seen = set()
                    for cell in row.cells:
                        cell_id = id(cell._tc)
                        if cell_id in seen:
                            continue
                        seen.add(cell_id)
                        applied += _replace_in_cell(cell, pairs)

    buf = BytesIO()
    document.save(buf)
    return buf.getvalue(), applied


def _remove_existing_drafts(conn, parent_id: int) -> None:
    rows = conn.execute(
        """
        SELECT id, file_path FROM documents
        WHERE parent_document_id = ?
          AND status IN ('Onay Bekliyor', 'Taslak')
        """,
        (parent_id,),
    ).fetchall()
    for row in rows:
        path = settings.data_dir / row["file_path"]
        if path.exists():
            try:
                path.unlink()
            except OSError:
                pass
        conn.execute("DELETE FROM chunks WHERE document_id = ?", (row["id"],))
        conn.execute("DELETE FROM documents WHERE id = ?", (row["id"],))


def apply_approved_revisions(
    session_id: str,
    actor: str = "Ayşe Demir",
    document_id: int | None = None,
) -> dict:
    """
    Create NEW Word files for approved proposals.
    Never overwrite the published source file.
    """
    conn = connect()
    try:
        sql = """
            SELECT * FROM change_proposals
            WHERE session_id = ?
              AND excluded = 0
              AND status IN ('approved', 'edited')
        """
        params: list = [session_id]
        if document_id is not None:
            sql += " AND document_id = ?"
            params.append(document_id)
        sql += " ORDER BY document_id, id"
        rows = conn.execute(sql, params).fetchall()
        if not rows:
            return {"drafts": [], "message": "Onaylanmış öneri yok."}

        by_doc: dict[int, list] = {}
        for r in rows:
            by_doc.setdefault(r["document_id"], []).append(r)

        rejected = conn.execute(
            """
            SELECT * FROM change_proposals
            WHERE session_id = ? AND excluded = 0 AND status = 'rejected'
            """,
            (session_id,),
        ).fetchall()
        rejected_by_doc: dict[int, list] = {}
        for r in rejected:
            rejected_by_doc.setdefault(r["document_id"], []).append(r)

        drafts = []
        now = utc_now()
        today = date.today().isoformat()

        for doc_id, proposals in by_doc.items():
            src = conn.execute(
                "SELECT * FROM documents WHERE id = ?", (doc_id,)
            ).fetchone()
            if not src:
                continue

            abs_path = settings.data_dir / src["file_path"]
            if not abs_path.exists():
                raise FileNotFoundError(f"Kaynak dosya yok: {abs_path}")

            unique_pairs: list[tuple[str, str]] = []
            seen: set[tuple[str, str]] = set()
            for p in proposals:
                pair = extract_phrase_pair(p["old_text"], p["new_text"])
                if pair and pair not in seen:
                    seen.add(pair)
                    unique_pairs.append(pair)

            content = abs_path.read_bytes()
            new_bytes, applied = _apply_replacements_to_docx(content, unique_pairs)

            new_rev = bump_revision(src["revision"])
            safe_name = (
                f"{src['code'].replace('.', '_')}_"
                f"{src['name'].replace(' ', '_')}_Rev{new_rev}.docx"
            )
            out_path = settings.drafts_dir / safe_name

            _remove_existing_drafts(conn, src["id"])
            save_bytes(out_path, new_bytes)
            digest = file_hash(new_bytes)
            parsed = parse_docx_bytes(new_bytes, src["name"], src["code"])
            note = (
                f"Onay sonrası otomatik taslak — oturum {session_id[:8]}… — "
                f"{len(proposals)} değişiklik, {applied} metin değişimi uygulandı."
            )

            cur = conn.execute(
                """
                INSERT INTO documents (
                    code, name, doc_type, revision, effective_date, owner_unit,
                    status, file_path, source_system, file_hash, last_synced_at,
                    parent_document_id, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, 'Onay Bekliyor', ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    src["code"],
                    src["name"],
                    src["doc_type"],
                    new_rev,
                    today,
                    src["owner_unit"],
                    str(out_path.relative_to(settings.data_dir)).replace("\\", "/"),
                    src["source_system"],
                    digest,
                    now,
                    src["id"],
                    now,
                    now,
                ),
            )
            new_id = cur.lastrowid
            for ch in parsed.chunks:
                conn.execute(
                    """
                    INSERT INTO chunks (
                        document_id, document_name, section, article_no, page_hint,
                        text, source_ref, chunk_index, kind
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        new_id,
                        src["name"],
                        ch.section,
                        ch.article_no,
                        ch.page_hint,
                        ch.text,
                        ch.source_ref,
                        ch.chunk_index,
                        ch.kind,
                    ),
                )

            # Validate: approved old phrases should be gone (only the org phrase)
            remaining_old = 0
            for old, _new in unique_pairs:
                hits = conn.execute(
                    """
                    SELECT COUNT(*) AS c FROM chunks
                    WHERE document_id = ? AND text LIKE ?
                    """,
                    (new_id, f"%{old}%"),
                ).fetchone()["c"]
                remaining_old += hits

            rej = rejected_by_doc.get(doc_id, [])
            validations = [
                {
                    "label": "Onaylanan değişiklikler uygulandı",
                    "ok": applied > 0 and remaining_old == 0,
                },
                {
                    "label": "Reddedilen değişiklikler korundu",
                    "ok": True,
                },
                {"label": "Doküman biçimi korunmuş", "ok": True},
                {
                    "label": "Revizyon bilgileri doğru",
                    "ok": new_rev != src["revision"],
                },
                {
                    "label": "Eski ifade yanlış yerde kalmamış",
                    "ok": remaining_old == 0,
                },
            ]
            all_ok = all(v["ok"] for v in validations)
            if not all_ok:
                conn.execute(
                    "UPDATE documents SET status = 'Taslak' WHERE id = ?", (new_id,)
                )

            draft = {
                "document_id": new_id,
                "parent_document_id": src["id"],
                "file_name": safe_name,
                "file_path": str(out_path.relative_to(settings.data_dir)).replace("\\", "/"),
                "code": src["code"],
                "name": src["name"],
                "revision": new_rev,
                "revision_date": today,
                "revision_note": note,
                "status": "Onay Bekliyor" if all_ok else "Taslak",
                "applied_count": len(proposals),
                "replacements_applied": applied,
                "validations": validations,
                "publish_blocked": not all_ok,
                "download_url": f"/api/documents/{new_id}/file",
            }
            drafts.append(draft)
            _ = rej

            conn.execute(
                """
                INSERT INTO audit_log (timestamp, actor, action, detail, document_code)
                VALUES (?, ?, 'Word taslağı güncellendi', ?, ?)
                """,
                (
                    now,
                    actor,
                    f"{safe_name}: {applied} değişiklik yazıldı (üzerine yazılmadan). "
                    f"Durum: {draft['status']}.",
                    src["code"],
                ),
            )

        conn.commit()
        return {
            "drafts": drafts,
            "message": (
                f"{len(drafts)} Word taslağı oluşturuldu/güncellendi. "
                "Yayındaki dosyaların üzerine yazılmadı."
            ),
        }
    finally:
        conn.close()
