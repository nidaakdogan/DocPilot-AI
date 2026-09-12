from __future__ import annotations

from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


ROOT_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="DOCPILOT_")

    app_name: str = "DocPilot AI"
    data_dir: Path = ROOT_DIR / "data"
    documents_dir: Path = ROOT_DIR / "data" / "documents"
    drafts_dir: Path = ROOT_DIR / "data" / "drafts"
    db_path: Path = ROOT_DIR / "data" / "docpilot.db"
    seed_zip: Path = ROOT_DIR / "seed" / "DocPilot_AI_Dummy_QMS_Paketi.zip"
    source_system: str = "LocalDocumentProvider"
    company: str = "DOC A.Ş"
    cors_origins: list[str] = ["http://localhost:5173", "http://127.0.0.1:5173"]


settings = Settings()
