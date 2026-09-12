from __future__ import annotations

import re
from pathlib import Path

from .base import DocumentProvider, ProviderDocument

CODE_RE = re.compile(r"^(?P<code>[PFTL]_\d{3})\s+(?P<name>.+)\.docx$", re.IGNORECASE)

TYPE_MAP = {
    "P": "Prosedür",
    "F": "Form",
    "T": "Talimat",
    "L": "Liste",
}

DEFAULT_META: dict[str, dict[str, str]] = {
    "F.001": {"revision": "02", "effective_date": "2025-02-01", "owner_unit": "Satın Alma Müdürlüğü"},
    "F.002": {"revision": "01", "effective_date": "2022-11-18", "owner_unit": "Strateji ve Süreç Yönetimi"},
    "F.003": {"revision": "03", "effective_date": "2024-08-08", "owner_unit": "Satın Alma Müdürlüğü"},
    "F.004": {"revision": "02", "effective_date": "2025-01-01", "owner_unit": "İnsan Kaynakları Müdürlüğü"},
    "F.005": {"revision": "03", "effective_date": "2025-02-22", "owner_unit": "Kalite Güvence Birimi"},
    "L.001": {"revision": "05", "effective_date": "2026-06-01", "owner_unit": "Genel Müdürlük"},
    "L.002": {"revision": "04", "effective_date": "2026-07-10", "owner_unit": "Kalite Güvence Birimi"},
    "L.003": {"revision": "06", "effective_date": "2026-07-10", "owner_unit": "Kalite Güvence Birimi"},
    "P.001": {"revision": "02", "effective_date": "2024-03-15", "owner_unit": "Kalite Birimi"},
    "P.002": {"revision": "03", "effective_date": "2025-02-01", "owner_unit": "Satın Alma Müdürlüğü"},
    "P.003": {"revision": "01", "effective_date": "2022-11-18", "owner_unit": "Strateji ve Süreç Yönetimi"},
    "P.004": {"revision": "04", "effective_date": "2026-01-12", "owner_unit": "Kalite Birimi"},
    "P.005": {"revision": "02", "effective_date": "2023-10-10", "owner_unit": "Kalite Güvence Birimi"},
    "P.006": {"revision": "01", "effective_date": "2021-05-20", "owner_unit": "İnsan Kaynakları Müdürlüğü"},
    "P.007": {"revision": "03", "effective_date": "2026-03-03", "owner_unit": "İnsan Kaynakları Müdürlüğü"},
    "P.008": {"revision": "02", "effective_date": "2024-08-08", "owner_unit": "Satın Alma Müdürlüğü"},
    "T.001": {"revision": "01", "effective_date": "2023-06-05", "owner_unit": "Satın Alma Müdürlüğü"},
    "T.002": {"revision": "03", "effective_date": "2025-02-22", "owner_unit": "Kalite Güvence Birimi"},
    "T.003": {"revision": "01", "effective_date": "2020-04-11", "owner_unit": "Kalite Birimi"},
    "T.004": {"revision": "02", "effective_date": "2025-01-01", "owner_unit": "İnsan Kaynakları Müdürlüğü"},
    "T.005": {"revision": "02", "effective_date": "2024-09-15", "owner_unit": "Kalite Güvence Birimi"},
}


def normalize_code(raw: str) -> str:
    return raw.replace("_", ".").upper()


class LocalDocumentProvider(DocumentProvider):
    """Reads demo QMS package from a local ZIP seed file (not used as a live DB)."""

    def __init__(self, zip_path: Path):
        self.zip_path = Path(zip_path)
        self._cache: dict[str, ProviderDocument] | None = None

    def get_source_label(self) -> str:
        return "LocalDocumentProvider"

    def _load(self) -> dict[str, ProviderDocument]:
        if self._cache is not None:
            return self._cache
        if not self.zip_path.exists():
            raise FileNotFoundError(f"Seed ZIP bulunamadı: {self.zip_path}")

        import zipfile

        docs: dict[str, ProviderDocument] = {}
        with zipfile.ZipFile(self.zip_path, "r") as zf:
            for info in zf.infolist():
                if not info.filename.lower().endswith(".docx"):
                    continue
                base = Path(info.filename.replace("\\", "/")).name
                m = CODE_RE.match(base)
                if not m:
                    continue
                code = normalize_code(m.group("code"))
                name = m.group("name").strip()
                prefix = code.split(".")[0]
                doc_type = TYPE_MAP.get(prefix, "Doküman")
                defaults = DEFAULT_META.get(
                    code,
                    {
                        "revision": "01",
                        "effective_date": "2024-01-01",
                        "owner_unit": "Kalite Birimi",
                    },
                )
                docs[code] = ProviderDocument(
                    remote_id=code,
                    code=code,
                    name=name,
                    doc_type=doc_type,
                    revision=defaults["revision"],
                    effective_date=defaults["effective_date"],
                    owner_unit=defaults["owner_unit"],
                    status="Yayında",
                    source_system=self.get_source_label(),
                    relative_name=f"{code.replace('.', '_')} {name}.docx",
                    content=zf.read(info),
                )

        self._cache = docs
        return docs

    def list_documents(self) -> list[ProviderDocument]:
        return sorted(self._load().values(), key=lambda d: d.code)

    def download(self, remote_id: str) -> bytes:
        docs = self._load()
        if remote_id not in docs:
            raise KeyError(remote_id)
        return docs[remote_id].content
