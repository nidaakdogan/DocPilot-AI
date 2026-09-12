from __future__ import annotations

from .base import DocumentProvider, ProviderDocument


class SharePointDocumentProvider(DocumentProvider):
    """
    Future production connector.
    Will use Microsoft Graph / SharePoint REST API.
    Not used in the local demo environment.
    """

    def __init__(self, site_url: str | None = None, library: str | None = None):
        self.site_url = site_url
        self.library = library

    def get_source_label(self) -> str:
        return "SharePointDocumentProvider"

    def list_documents(self) -> list[ProviderDocument]:
        raise NotImplementedError(
            "SharePointDocumentProvider henüz bağlı değil. "
            "Demo ortamında LocalDocumentProvider kullanın."
        )

    def download(self, remote_id: str) -> bytes:
        raise NotImplementedError(
            f"SharePoint indirme henüz uygulanmadı: {remote_id}"
        )
