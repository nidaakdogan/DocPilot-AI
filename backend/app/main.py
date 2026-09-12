from __future__ import annotations

from pathlib import Path

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

from .config import settings
from .db import connect, init_db
from .services.bulk_update import analyze_bulk_replace, bulk_set_status, update_proposal_status
from .services.revision import apply_approved_revisions
from .services.seed import ensure_startup_seed, seed_from_provider
from .services.assistant import ask_question

app = FastAPI(title=settings.app_name, version="0.2.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup() -> None:
    init_db()
    ensure_startup_seed()


class AnalyzeRequest(BaseModel):
    command: str = Field(
        default=(
            "Tüm dokümanlarda 'Kalite Birimi' ifadesini "
            "'Kalite Güvence Birimi' olarak değiştir."
        )
    )


class ProposalUpdate(BaseModel):
    status: str
    new_text: str | None = None
    actor: str = "Ayşe Demir"


class BulkStatusRequest(BaseModel):
    session_id: str
    status: str
    document_code: str | None = None
    actor: str = "Ayşe Demir"


class DraftRequest(BaseModel):
    session_id: str
    actor: str = "Ayşe Demir"


class AskRequest(BaseModel):
    question: str


@app.get("/api/health")
def health():
    return {"ok": True, "app": settings.app_name}


@app.get("/api/meta")
def meta():
    return {
        "company": settings.company,
        "source_system": settings.source_system,
        "provider": "LocalDocumentProvider",
        "future_provider": "SharePointDocumentProvider",
        "documents_dir": str(settings.documents_dir),
        "db_path": str(settings.db_path),
    }


@app.post("/api/admin/reseed")
def reseed():
    return seed_from_provider(force=True)


@app.get("/api/documents")
def list_documents(status: str | None = None):
    conn = connect()
    try:
        if status:
            rows = conn.execute(
                "SELECT * FROM documents WHERE status = ? ORDER BY code, revision DESC",
                (status,),
            ).fetchall()
        else:
            # Document pool: prefer active published, include drafts too
            rows = conn.execute(
                """
                SELECT * FROM documents
                WHERE status IN ('Yayında', 'Onay Bekliyor', 'Taslak')
                ORDER BY
                  CASE status
                    WHEN 'Yayında' THEN 0
                    WHEN 'Onay Bekliyor' THEN 1
                    WHEN 'Taslak' THEN 2
                    ELSE 3
                  END,
                  code
                """
            ).fetchall()
        return {"items": [dict(r) for r in rows], "count": len(rows)}
    finally:
        conn.close()


@app.get("/api/documents/{document_id}")
def get_document(document_id: int):
    conn = connect()
    try:
        doc = conn.execute(
            "SELECT * FROM documents WHERE id = ?", (document_id,)
        ).fetchone()
        if not doc:
            raise HTTPException(404, "Doküman bulunamadı")
        chunks = conn.execute(
            """
            SELECT id, section, article_no, page_hint, text, source_ref, chunk_index, kind
            FROM chunks WHERE document_id = ? ORDER BY chunk_index
            """,
            (document_id,),
        ).fetchall()
        return {"document": dict(doc), "chunks": [dict(c) for c in chunks]}
    finally:
        conn.close()


@app.get("/api/documents/{document_id}/preview")
def preview_document(document_id: int, chunk_id: int | None = None):
    conn = connect()
    try:
        doc = conn.execute(
            "SELECT * FROM documents WHERE id = ?", (document_id,)
        ).fetchone()
        if not doc:
            raise HTTPException(404, "Doküman bulunamadı")
        highlight = None
        if chunk_id:
            ch = conn.execute(
                "SELECT * FROM chunks WHERE id = ? AND document_id = ?",
                (chunk_id, document_id),
            ).fetchone()
            if ch:
                highlight = dict(ch)
        return {"document": dict(doc), "highlight": highlight}
    finally:
        conn.close()


@app.get("/api/documents/{document_id}/file")
def download_file(document_id: int):
    conn = connect()
    try:
        doc = conn.execute(
            "SELECT * FROM documents WHERE id = ?", (document_id,)
        ).fetchone()
        if not doc:
            raise HTTPException(404, "Doküman bulunamadı")
        path = settings.data_dir / doc["file_path"]
        if not path.exists():
            raise HTTPException(404, "Dosya bulunamadı")
        return FileResponse(
            path,
            filename=Path(doc["file_path"]).name,
            media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        )
    finally:
        conn.close()


@app.post("/api/bulk-update/analyze")
def bulk_analyze(body: AnalyzeRequest):
    try:
        return analyze_bulk_replace(body.command)
    except ValueError as e:
        raise HTTPException(400, str(e)) from e


@app.patch("/api/bulk-update/proposals/{proposal_id}")
def patch_proposal(proposal_id: int, body: ProposalUpdate):
    try:
        updated = update_proposal_status(
            proposal_id, body.status, body.new_text, body.actor
        )
        drafts_result: dict = {"drafts": [], "message": ""}
        if body.status in {"approved", "edited"}:
            drafts_result = apply_approved_revisions(
                updated["session_id"],
                body.actor,
                document_id=updated["document_id"],
            )
        return {
            "proposal": {k: v for k, v in updated.items() if k != "session_id"},
            **drafts_result,
        }
    except KeyError as e:
        raise HTTPException(404, str(e)) from e
    except ValueError as e:
        raise HTTPException(400, str(e)) from e


@app.post("/api/bulk-update/bulk-status")
def set_bulk_status(body: BulkStatusRequest):
    if body.status not in {"approved", "rejected"}:
        raise HTTPException(400, "status approved veya rejected olmalı")
    count = bulk_set_status(
        body.session_id, body.status, body.document_code, body.actor
    )
    drafts_result: dict = {"drafts": [], "message": ""}
    if body.status == "approved":
        drafts_result = apply_approved_revisions(body.session_id, body.actor)
    return {"updated": count, **drafts_result}


@app.post("/api/bulk-update/create-drafts")
def create_drafts(body: DraftRequest):
    """Human approval gate — only approved/edited proposals are written to NEW files."""
    return apply_approved_revisions(body.session_id, body.actor)


@app.get("/api/audit-log")
def audit_log(limit: int = Query(100, ge=1, le=500)):
    conn = connect()
    try:
        rows = conn.execute(
            "SELECT * FROM audit_log ORDER BY id DESC LIMIT ?", (limit,)
        ).fetchall()
        return {"items": [dict(r) for r in rows]}
    finally:
        conn.close()


@app.post("/api/assistant/ask")
def assistant_ask(body: AskRequest):
    if not body.question.strip():
        raise HTTPException(400, "Soru boş olamaz")
    result = ask_question(body.question)
    return {"answer": result.answer, "sources": result.sources}
