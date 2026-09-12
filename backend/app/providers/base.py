from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass
from pathlib import Path


@dataclass
class ProviderDocument:
    """Normalized document descriptor independent of source system."""

    remote_id: str
    code: str
    name: str
    doc_type: str
    revision: str
    effective_date: str | None
    owner_unit: str | None
    status: str
    source_system: str
    relative_name: str
    content: bytes


class DocumentProvider(ABC):
    """
    Abstraction for document sources.
    Demo: LocalDocumentProvider (ZIP / local folder)
    Production: SharePointDocumentProvider (Microsoft Graph / SharePoint API)
    """

    @abstractmethod
    def list_documents(self) -> list[ProviderDocument]:
        raise NotImplementedError

    @abstractmethod
    def download(self, remote_id: str) -> bytes:
        raise NotImplementedError

    @abstractmethod
    def get_source_label(self) -> str:
        raise NotImplementedError
