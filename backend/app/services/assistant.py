from __future__ import annotations

import re
from dataclasses import dataclass

from ..config import settings
from ..db import connect


@dataclass
class AskResult:
    answer: str
    sources: list[str]


def _norm(q: str) -> str:
    return re.sub(r"\s+", " ", q.strip().lower())


def _tokens(q: str) -> list[str]:
    stop = {
        "ve",
        "veya",
        "ile",
        "bir",
        "bu",
        "şu",
        "ne",
        "nedir",
        "hangi",
        "kaç",
        "tane",
        "mi",
        "mı",
        "mu",
        "mü",
        "var",
        "olan",
        "için",
        "nasıl",
        "kim",
        "the",
        "a",
        "an",
        "dokuman",
        "doküman",
        "döküman",
        "dokümanlar",
        "dökümanlar",
    }
    raw = re.findall(r"[a-zA-ZçğıöşüÇĞİÖŞÜ0-9\.]+", q.lower())
    return [t for t in raw if len(t) > 2 and t not in stop]


def ask_question(question: str) -> AskResult:
    q = _norm(question)
    if not q:
        return AskResult("Lütfen bir soru yazın.", [])

    conn = connect()
    try:
        docs = conn.execute(
            """
            SELECT id, code, name, revision, status, doc_type, owner_unit
            FROM documents
            WHERE status IN ('Yayında', 'Onay Bekliyor', 'Taslak')
            ORDER BY code
            """
        ).fetchall()
        published = [d for d in docs if d["status"] == "Yayında"]
        drafts = [d for d in docs if d["status"] in ("Onay Bekliyor", "Taslak")]

        # --- count / inventory ---
        if any(
            k in q
            for k in (
                "kaç",
                "adet",
                "sayı",
                "how many",
                "kaç tane",
                "toplam doküman",
                "toplam döküman",
                "kaç doküman",
                "kaç döküman",
            )
        ) or (("doküman" in q or "döküman" in q or "dokuman" in q) and "var" in q):
            by_type: dict[str, int] = {}
            for d in published:
                by_type[d["doc_type"]] = by_type.get(d["doc_type"], 0) + 1
            type_line = ", ".join(f"{k}: {v}" for k, v in sorted(by_type.items()))
            answer = (
                f"{settings.company} doküman havuzunda şu an "
                f"**{len(published)} yayında** doküman var"
            )
            if drafts:
                answer += f"; ayrıca {len(drafts)} taslak/onay bekleyen sürüm mevcut"
            answer += "."
            if type_line:
                answer += f" Tür dağılımı — {type_line}."
            sources = [
                f"{d['code']} · {d['name']} · Rev {d['revision']} · {d['status']}"
                for d in published[:8]
            ]
            if len(published) > 8:
                sources.append(f"… ve {len(published) - 8} doküman daha (Doküman Havuzu)")
            return AskResult(answer.replace("**", ""), sources)

        # --- list documents ---
        if any(k in q for k in ("listele", "hangileri", "hangi doküman", "dokümanlar neler")):
            lines = [
                f"{d['code']} — {d['name']} (Rev {d['revision']}, {d['status']})"
                for d in published
            ]
            answer = f"Yayındaki {len(published)} doküman:\n" + "\n".join(lines)
            return AskResult(
                answer,
                [f"{d['code']} · {d['name']}" for d in published[:10]],
            )

        # --- company ---
        if "nida" in q or "şirket" in q or "firma" in q or "kurum" in q:
            return AskResult(
                f"Demo kuruluş: {settings.company}. Dokümanlar LocalDocumentProvider "
                f"ile seed edilmiştir.",
                [f"Sistem · {settings.company}"],
            )

        # --- code lookup P.001 etc ---
        code_m = re.search(r"\b([pftl])[\.\_\s]?(\d{3})\b", q, re.I)
        if code_m:
            code = f"{code_m.group(1).upper()}.{code_m.group(2)}"
            doc = next((d for d in docs if d["code"] == code), None)
            if doc:
                chunks = conn.execute(
                    """
                    SELECT section, text, source_ref FROM chunks
                    WHERE document_id = ?
                    ORDER BY chunk_index LIMIT 6
                    """,
                    (doc["id"],),
                ).fetchall()
                preview = " ".join(c["text"] for c in chunks[:3])[:420]
                answer = (
                    f"{doc['code']} {doc['name']} — Rev {doc['revision']}, "
                    f"durum: {doc['status']}, birim: {doc['owner_unit'] or '—'}. "
                    f"Özet içerik: {preview}…"
                )
                sources = [
                    f"{doc['code']} · {c['source_ref']}" for c in chunks[:4]
                ] or [f"{doc['code']} · {doc['name']}"]
                return AskResult(answer, sources)

        # --- semantic-ish keyword search on chunks ---
        tokens = _tokens(q)
        scored: list[tuple[int, object, object]] = []
        if tokens:
            # Build LIKE query for each token
            for d in published:
                chunks = conn.execute(
                    """
                    SELECT id, section, article_no, text, source_ref, chunk_index
                    FROM chunks WHERE document_id = ?
                    """,
                    (d["id"],),
                ).fetchall()
                for ch in chunks:
                    text_l = (ch["text"] or "").lower()
                    score = sum(1 for t in tokens if t in text_l)
                    # boost if question words appear
                    if "sorumlu" in q and "sorumlu" in text_l:
                        score += 2
                    if "kalite" in q and "kalite" in text_l:
                        score += 1
                    if score > 0:
                        scored.append((score, d, ch))

        scored.sort(key=lambda x: (-x[0], x[1]["code"], x[2]["chunk_index"]))
        if scored:
            top = scored[:5]
            best_doc, best_ch = top[0][1], top[0][2]
            answer = (
                f"{best_doc['code']} {best_doc['name']} (Rev {best_doc['revision']}) "
                f"içinde ilgili bölüm bulundu:\n\n"
                f"“{best_ch['text']}”\n\n"
                f"Kaynak: {best_ch['source_ref']}."
            )
            if len(top) > 1:
                answer += f"\n\nBenzer {len(top) - 1} eşleşme daha var."
            sources = [
                f"{d['code']} · {ch['source_ref']}"
                for _, d, ch in top
            ]
            return AskResult(answer, sources)

        # fallback
        return AskResult(
            f"Bu soruya net bir metin eşleşmesi bulunamadı. "
            f"Havuzda {len(published)} yayında doküman var. "
            f"Örn: “kaç doküman var?”, “P.001 nedir?”, “Kalite Birimi kimden sorumlu?”",
            [f"{d['code']} · {d['name']}" for d in published[:5]],
        )
    finally:
        conn.close()
