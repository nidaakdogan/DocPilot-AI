from __future__ import annotations

import hashlib
import re
from dataclasses import dataclass
from io import BytesIO
from pathlib import Path

from docx import Document

SECTION_RE = re.compile(
    r"^(?P<section>\d+(?:\.\d+)*)\s+[–\-]?\s*(?P<title>.+)$"
)
ARTICLE_RE = re.compile(r"^(?P<article>\d+(?:\.\d+)+)\b")
META_PATTERNS = {
    "code": re.compile(r"(Doküman\s*Kodu|Dokuman\s*Kodu|Belge\s*No)\s*[:：]\s*(.+)", re.I),
    "name": re.compile(r"(Doküman\s*Adı|Dokuman\s*Adi|Doküman\s*Adi)\s*[:：]\s*(.+)", re.I),
    "revision": re.compile(r"(Revizyon|Rev\.?)\s*[:：]\s*(.+)", re.I),
    "effective_date": re.compile(
        r"(Yürürlük\s*Tarihi|Yururluk\s*Tarihi|Yürürlük)\s*[:：]\s*(.+)", re.I
    ),
    "owner_unit": re.compile(
        r"(Süreç\s*Sahibi|Surec\s*Sahibi|Hazırlayan\s*Birim)\s*[:：]\s*(.+)", re.I
    ),
}

# Header tables often use label | value | label | value cells
META_LABELS = {
    "code": re.compile(r"^(Doküman\s*Kodu|Dokuman\s*Kodu|Belge\s*No)$", re.I),
    "name": re.compile(r"^(Doküman\s*Adı|Dokuman\s*Adi|Doküman\s*Adi)$", re.I),
    "revision": re.compile(r"^(Revizyon|Rev\.?)$", re.I),
    "effective_date": re.compile(r"^(Yürürlük\s*Tarihi|Yururluk\s*Tarihi|Yürürlük)$", re.I),
    "owner_unit": re.compile(r"^(Süreç\s*Sahibi|Surec\s*Sahibi|Hazırlayan\s*Birim)$", re.I),
}


def _normalize_revision(value: str | None) -> str | None:
    if not value:
        return None
    v = value.strip()
    if v.lower().startswith("rev"):
        v = v.split()[-1].strip(".:")
    # Prefer bare revision numbers like 06 / 6 → keep as found digits
    m = re.search(r"(\d{1,3})", v)
    return m.group(1).zfill(2) if m else v


def _normalize_date(value: str | None) -> str | None:
    """Normalize DD.MM.YYYY / DD/MM/YYYY to ISO YYYY-MM-DD when possible."""
    if not value:
        return None
    v = value.strip()
    m = re.match(r"^(\d{1,2})[./](\d{1,2})[./](\d{4})$", v)
    if m:
        day, month, year = m.groups()
        return f"{year}-{int(month):02d}-{int(day):02d}"
    if re.match(r"^\d{4}-\d{2}-\d{2}$", v):
        return v
    return v


def _fill_meta_from_text(text: str, meta: dict[str, str | None]) -> None:
    for key, pattern in META_PATTERNS.items():
        if meta[key]:
            continue
        m = pattern.search(text)
        if m:
            meta[key] = m.group(2).strip()


def _fill_meta_from_cells(cells: list[str], meta: dict[str, str | None]) -> None:
    """Read label/value pairs from a header-style table row."""
    # Deduplicate python-docx merged-cell repeats while keeping order
    deduped: list[str] = []
    for cell in cells:
        text = cell.strip()
        if deduped and deduped[-1] == text:
            continue
        deduped.append(text)

    for i, label in enumerate(deduped):
        if not label or i + 1 >= len(deduped):
            continue
        value = deduped[i + 1].strip()
        if not value:
            continue
        # Skip if next cell is also a known label (malformed / odd rows)
        if any(p.match(value) for p in META_LABELS.values()):
            continue
        for key, pattern in META_LABELS.items():
            if meta[key]:
                continue
            if pattern.match(label):
                meta[key] = value
                break
    # Also allow "Revizyon: 06" packed into a single cell
    for cell in deduped:
        _fill_meta_from_text(cell, meta)


@dataclass
class ParsedChunk:
    section: str | None
    article_no: str | None
    page_hint: str | None
    text: str
    source_ref: str
    kind: str
    chunk_index: int


@dataclass
class ParsedDocument:
    code: str | None
    name: str | None
    revision: str | None
    effective_date: str | None
    owner_unit: str | None
    chunks: list[ParsedChunk]


def file_hash(content: bytes) -> str:
    return hashlib.sha256(content).hexdigest()


def _paragraph_text(p) -> str:
    return "".join(run.text for run in p.runs) if p.runs else (p.text or "")


def parse_docx_bytes(content: bytes, document_name: str, document_code: str) -> ParsedDocument:
    doc = Document(BytesIO(content))
    meta: dict[str, str | None] = {
        "code": None,
        "name": None,
        "revision": None,
        "effective_date": None,
        "owner_unit": None,
    }

    current_section = "Genel"
    chunks: list[ParsedChunk] = []
    idx = 0

    # Prefer kapak / header metadata tables before body paragraphs
    for ti, table in enumerate(doc.tables, start=1):
        if ti > 2:
            break
        for ri, row in enumerate(table.rows, start=1):
            if ri > 6:
                break
            raw_cells = [(c.text or "").strip() for c in row.cells]
            _fill_meta_from_cells(raw_cells, meta)

    title_candidate: str | None = None
    for p in doc.paragraphs:
        text = _paragraph_text(p).strip()
        if not text:
            continue

        if title_candidate is None and len(text) < 120:
            title_candidate = text

        _fill_meta_from_text(text, meta)

        style_name = (p.style.name or "") if p.style else ""
        is_heading = style_name.lower().startswith("heading") or style_name.lower().startswith(
            "başlık"
        )

        sec_match = SECTION_RE.match(text)
        if is_heading or sec_match:
            if sec_match:
                current_section = f"{sec_match.group('section')} {sec_match.group('title')}".strip()
            else:
                current_section = text
            article_no = sec_match.group("section") if sec_match else None
            kind = "heading"
        else:
            art = ARTICLE_RE.match(text)
            article_no = art.group("article") if art else None
            kind = "paragraph"

        source_ref = f"{document_code} · {current_section}"
        if article_no:
            source_ref += f" · Madde {article_no}"

        chunks.append(
            ParsedChunk(
                section=current_section,
                article_no=article_no,
                page_hint=None,
                text=text,
                source_ref=source_ref,
                kind=kind,
                chunk_index=idx,
            )
        )
        idx += 1

    for ti, table in enumerate(doc.tables, start=1):
        for ri, row in enumerate(table.rows, start=1):
            raw_cells = [(c.text or "").strip() for c in row.cells]
            cells = [c for c in raw_cells if c]
            if not cells:
                continue
            text = " | ".join(cells)
            section = f"{current_section} · Tablo {ti}"
            source_ref = f"{document_code} · {section} · Satır {ri}"
            chunks.append(
                ParsedChunk(
                    section=section,
                    article_no=None,
                    page_hint=f"Tablo {ti}",
                    text=text,
                    source_ref=source_ref,
                    kind="table_row",
                    chunk_index=idx,
                )
            )
            idx += 1

    if not chunks:
        chunks.append(
            ParsedChunk(
                section="Genel",
                article_no=None,
                page_hint=None,
                text=f"(Boş içerik) {document_name}",
                source_ref=f"{document_code} · Genel",
                kind="paragraph",
                chunk_index=0,
            )
        )

    display_name = meta["name"] or title_candidate or document_name

    return ParsedDocument(
        code=meta["code"],
        name=display_name.strip() if display_name else None,
        revision=_normalize_revision(meta["revision"]),
        effective_date=_normalize_date(meta["effective_date"]),
        owner_unit=meta["owner_unit"],
        chunks=chunks,
    )


def save_bytes(path: Path, content: bytes) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(content)
