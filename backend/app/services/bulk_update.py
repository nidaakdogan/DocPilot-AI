from __future__ import annotations

import re
import uuid
from datetime import datetime, timezone

from ..db import connect

EXCLUSION_PHRASES = [
    "ürün kalitesi",
    "urun kalitesi",
    "kalite hedefleri",
    "kalite kayıtları",
    "kalite kayitlari",
    "kalite bilinci",
    "süreç kalitesi",
    "surec kalitesi",
    "kalite performansı",
    "kalite performansi",
    "kaliteye etki",
    "tedarikçi kalite",
    "tedarikci kalite",
]


def utc_now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")


def parse_replace_command(command: str) -> tuple[str, str] | None:
    patterns = [
        r"['\"](.+?)['\"].*?(?:ifadesini|ifadeyi).*?['\"](.+?)['\"]",
        r"['\"](.+?)['\"].*?(?:→|->|=>).*?['\"](.+?)['\"]",
        r"(.+?)\s+ifadesini\s+(.+?)\s+olarak\s+değiştir",
    ]
    for p in patterns:
        m = re.search(p, command, re.IGNORECASE | re.DOTALL)
        if m:
            return m.group(1).strip(), m.group(2).strip()
    if "kalite birimi" in command.lower() and "kalite güvence" in command.lower():
        return "Kalite Birimi", "Kalite Güvence Birimi"
    return None


def _risk_for(text: str) -> str:
    lower = text.lower()
    if any(k in lower for k in ("imza", "onay", "serbest bırak", "imha")):
        return "high"
    if any(k in lower for k in ("tanım", "sorumluluk", "yetki")):
        return "medium"
    return "low"


def _row_to_proposal(r) -> dict:
    return {
        "id": r["id"],
        "document_id": r["document_id"],
        "chunk_id": r["chunk_id"],
        "document_code": r["document_code"],
        "document_name": r["document_name"],
        "revision": r["revision"],
        "section": r["section"],
        "article_no": r["article_no"],
        "page_hint": r["page_hint"],
        "old_text": r["old_text"],
        "new_text": r["new_text"],
        "reason": r["reason"],
        "risk": r["risk"],
        "status": r["status"],
        "excluded": bool(r["excluded"]),
        "exclude_reason": r["exclude_reason"],
        "open_url": f"/api/documents/{r['document_id']}/preview?chunk_id={r['chunk_id']}",
    }


def analyze_bulk_replace(command: str) -> dict:
    parsed = parse_replace_command(command)
    if not parsed:
        raise ValueError(
            "Komut anlaşılamadı. Örnek: Tüm dokümanlarda 'Kalite Birimi' ifadesini "
            "'Kalite Güvence Birimi' olarak değiştir."
        )
    find, replace = parsed
    session_id = str(uuid.uuid4())
    now = utc_now()
    find_re = re.compile(re.escape(find), re.IGNORECASE)

    conn = connect()
    try:
        docs = conn.execute(
            """
            SELECT id, code, name, revision, status
            FROM documents
            WHERE status = 'Yayında'
            ORDER BY code
            """
        ).fetchall()

        candidates = 0
        affected_codes: set[str] = set()

        for doc in docs:
            # Exact org-unit matches → proposals
            chunks = conn.execute(
                """
                SELECT id, section, article_no, page_hint, text, source_ref, chunk_index
                FROM chunks
                WHERE document_id = ? AND text LIKE ?
                ORDER BY chunk_index
                """,
                (doc["id"], f"%{find}%"),
            ).fetchall()

            for ch in chunks:
                text = ch["text"]
                if not find_re.search(text):
                    continue
                candidates += 1
                new_text = find_re.sub(replace, text)
                if new_text == text:
                    continue
                risk = _risk_for(text)
                reason = f"'{find}' → '{replace}'"
                affected_codes.add(doc["code"])
                conn.execute(
                    """
                    INSERT INTO change_proposals (
                        session_id, document_id, chunk_id, document_code, document_name,
                        revision, section, article_no, page_hint, old_text, new_text,
                        reason, risk, status, excluded, exclude_reason, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 0, NULL, ?)
                    """,
                    (
                        session_id,
                        doc["id"],
                        ch["id"],
                        doc["code"],
                        doc["name"],
                        doc["revision"],
                        ch["section"],
                        ch["article_no"],
                        ch["page_hint"] or ch["section"],
                        text,
                        new_text,
                        reason,
                        risk,
                        now,
                    ),
                )

            # Conceptual exclusions for demo transparency
            for phrase in EXCLUSION_PHRASES:
                extras = conn.execute(
                    """
                    SELECT id, section, article_no, page_hint, text, source_ref
                    FROM chunks
                    WHERE document_id = ?
                      AND lower(text) LIKE ?
                      AND lower(text) NOT LIKE ?
                    ORDER BY chunk_index
                    LIMIT 2
                    """,
                    (doc["id"], f"%{phrase}%", f"%{find.lower()}%"),
                ).fetchall()
                for ch in extras:
                    candidates += 1
                    conn.execute(
                        """
                        INSERT INTO change_proposals (
                            session_id, document_id, chunk_id, document_code, document_name,
                            revision, section, article_no, page_hint, old_text, new_text,
                            reason, risk, status, excluded, exclude_reason, created_at
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', 'low', 'pending', 1, ?, ?)
                        """,
                        (
                            session_id,
                            doc["id"],
                            ch["id"],
                            doc["code"],
                            doc["name"],
                            doc["revision"],
                            ch["section"],
                            ch["article_no"],
                            ch["page_hint"] or ch["section"],
                            ch["text"],
                            ch["text"],
                            f"“{phrase}” kavramsal kullanım; birim adı değil.",
                            now,
                        ),
                    )

        proposals = [
            _row_to_proposal(r)
            for r in conn.execute(
                """
                SELECT * FROM change_proposals
                WHERE session_id = ? AND excluded = 0
                ORDER BY document_code, id
                """,
                (session_id,),
            ).fetchall()
        ]
        excluded_items = [
            _row_to_proposal(r)
            for r in conn.execute(
                """
                SELECT * FROM change_proposals
                WHERE session_id = ? AND excluded = 1
                ORDER BY document_code, id
                """,
                (session_id,),
            ).fetchall()
        ]

        conn.execute(
            """
            INSERT INTO audit_log (timestamp, actor, action, detail, document_code)
            VALUES (?, 'AI Süreç Asistanı', 'Toplu analiz', ?, NULL)
            """,
            (
                now,
                f"'{find}' → '{replace}'. {len(docs)} doküman tarandı, "
                f"{len(proposals)} öneri, {len(excluded_items)} bağlam dışı. "
                f"Dosya değiştirilmedi. Oturum: {session_id}",
            ),
        )
        conn.commit()

        return {
            "session_id": session_id,
            "command": command,
            "find": find,
            "replace": replace,
            "summary": {
                "scanned": len(docs),
                "affected": len(affected_codes),
                "candidates": candidates,
                "proposed": len(proposals),
                "excluded": len(excluded_items),
            },
            "proposals": proposals,
            "excluded": excluded_items,
            "message": "AI yalnızca öneri üretti. İnsan onayı olmadan dosya değiştirilmez.",
        }
    finally:
        conn.close()


def update_proposal_status(
    proposal_id: int, status: str, new_text: str | None = None, actor: str = "Ayşe Demir"
) -> dict:
    if status not in {"pending", "approved", "rejected", "edited"}:
        raise ValueError("Geçersiz durum")
    conn = connect()
    try:
        row = conn.execute(
            "SELECT * FROM change_proposals WHERE id = ?", (proposal_id,)
        ).fetchone()
        if not row:
            raise KeyError("Öneri bulunamadı")
        if new_text is not None:
            conn.execute(
                "UPDATE change_proposals SET status = ?, new_text = ? WHERE id = ?",
                (status, new_text, proposal_id),
            )
        else:
            conn.execute(
                "UPDATE change_proposals SET status = ? WHERE id = ?",
                (status, proposal_id),
            )
        conn.execute(
            """
            INSERT INTO audit_log (timestamp, actor, action, detail, document_code)
            VALUES (?, ?, ?, ?, ?)
            """,
            (
                utc_now(),
                actor,
                f"Öneri {status}",
                f"{row['document_code']} — {row['section']}",
                row["document_code"],
            ),
        )
        conn.commit()
        updated = conn.execute(
            "SELECT * FROM change_proposals WHERE id = ?", (proposal_id,)
        ).fetchone()
        result = _row_to_proposal(updated)
        result["session_id"] = updated["session_id"]
        return result
    finally:
        conn.close()


def bulk_set_status(
    session_id: str,
    status: str,
    document_code: str | None = None,
    actor: str = "Ayşe Demir",
) -> int:
    conn = connect()
    try:
        if document_code:
            cur = conn.execute(
                """
                UPDATE change_proposals
                SET status = ?
                WHERE session_id = ? AND excluded = 0 AND status = 'pending'
                  AND document_code = ?
                """,
                (status, session_id, document_code),
            )
            detail = f"{document_code} için bekleyen öneriler → {status}"
        else:
            cur = conn.execute(
                """
                UPDATE change_proposals
                SET status = ?
                WHERE session_id = ? AND excluded = 0 AND status = 'pending'
                """,
                (status, session_id),
            )
            detail = f"Oturum {session_id[:8]}… toplu → {status}"
        conn.execute(
            """
            INSERT INTO audit_log (timestamp, actor, action, detail, document_code)
            VALUES (?, ?, ?, ?, ?)
            """,
            (utc_now(), actor, "Toplu durum", detail, document_code),
        )
        conn.commit()
        return cur.rowcount
    finally:
        conn.close()
