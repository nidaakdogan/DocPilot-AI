from __future__ import annotations

import re
from datetime import datetime, timezone
from pathlib import Path

from ..config import settings
from ..db import connect, init_db
from ..providers import get_document_provider
from ..providers.base import DocumentProvider
from .parser import file_hash, parse_docx_bytes, save_bytes


def utc_now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")


def is_seeded(conn) -> bool:
    row = conn.execute(
        "SELECT value FROM sync_state WHERE key = 'seed_completed'"
    ).fetchone()
    return bool(row and row["value"] == "1")


def seed_from_provider(provider: DocumentProvider | None = None, force: bool = False) -> dict:
    """
    Extract ZIP documents into data/documents and register metadata + chunks in SQLite.
    ZIP is only a seed package — not used as the live database.
    """
    init_db()
    conn = connect()
    try:
        if is_seeded(conn) and not force:
            count = conn.execute(
                "SELECT COUNT(*) AS c FROM documents WHERE status = 'Yayında'"
            ).fetchone()["c"]
            return {"seeded": False, "already_seeded": True, "document_count": count}

        if force:
            conn.execute("DELETE FROM change_proposals")
            conn.execute("DELETE FROM chunks")
            conn.execute("DELETE FROM documents")
            conn.execute("DELETE FROM sync_state WHERE key = 'seed_completed'")
            conn.commit()

        provider = provider or get_document_provider("local")
        docs = provider.list_documents()
        now = utc_now()
        inserted = 0

        for doc in docs:
            content = doc.content
            digest = file_hash(content)
            dest = settings.documents_dir / doc.relative_name
            save_bytes(dest, content)

            parsed = parse_docx_bytes(content, doc.name, doc.code)
            # Word kapak tablosu her zaman öncelikli; dosya adı / DEFAULT_META yalnızca yedek
            name = (parsed.name or doc.name).strip()
            revision = (parsed.revision or doc.revision or "01").strip()
            if revision.lower().startswith("rev"):
                revision = revision.split()[-1].strip(".:")
            m = re.search(r"(\d{1,3})", revision)
            if m:
                revision = m.group(1).zfill(2)
            effective = parsed.effective_date or doc.effective_date
            owner = parsed.owner_unit or doc.owner_unit

            cur = conn.execute(
                """
                INSERT INTO documents (
                    code, name, doc_type, revision, effective_date, owner_unit,
                    status, file_path, source_system, file_hash, last_synced_at,
                    parent_document_id, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)
                """,
                (
                    doc.code,
                    name,
                    doc.doc_type,
                    revision,
                    effective,
                    owner,
                    "Yayında",
                    str(dest.relative_to(settings.data_dir)).replace("\\", "/"),
                    provider.get_source_label(),
                    digest,
                    now,
                    now,
                    now,
                ),
            )
            doc_id = cur.lastrowid

            for ch in parsed.chunks:
                conn.execute(
                    """
                    INSERT INTO chunks (
                        document_id, document_name, section, article_no, page_hint,
                        text, source_ref, chunk_index, kind
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        doc_id,
                        name,
                        ch.section,
                        ch.article_no,
                        ch.page_hint,
                        ch.text,
                        ch.source_ref,
                        ch.chunk_index,
                        ch.kind,
                    ),
                )
            inserted += 1

        conn.execute(
            "INSERT OR REPLACE INTO sync_state(key, value) VALUES ('seed_completed', '1')"
        )
        conn.execute(
            "INSERT OR REPLACE INTO sync_state(key, value) VALUES ('last_seed_at', ?)",
            (now,),
        )
        conn.execute(
            """
            INSERT INTO audit_log (timestamp, actor, action, detail, document_code)
            VALUES (?, ?, ?, ?, NULL)
            """,
            (
                now,
                "Sistem",
                "Seed tamamlandı",
                f"{inserted} Word dokümanı ZIP paketinden çıkarıldı, data/documents altına kaydedildi ve SQLite'a aktarıldı. Kaynak: {provider.get_source_label()}",
            ),
        )
        conn.commit()
        return {
            "seeded": True,
            "already_seeded": False,
            "document_count": inserted,
            "source": provider.get_source_label(),
            "documents_dir": str(settings.documents_dir),
        }
    finally:
        conn.close()


def ensure_startup_seed() -> dict:
    settings.documents_dir.mkdir(parents=True, exist_ok=True)
    settings.drafts_dir.mkdir(parents=True, exist_ok=True)
    return seed_from_provider()
