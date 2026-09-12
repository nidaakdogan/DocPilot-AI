from __future__ import annotations

from .base import DocumentProvider
from .local import LocalDocumentProvider
from .sharepoint import SharePointDocumentProvider
from ..config import settings


def get_document_provider(kind: str | None = None) -> DocumentProvider:
    """Factory — swap Local ↔ SharePoint without changing business logic."""
    provider = (kind or "local").lower()
    if provider in {"sharepoint", "sp", "graph"}:
        return SharePointDocumentProvider()
    return LocalDocumentProvider(settings.seed_zip)
