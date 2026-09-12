# DocPilot AI

Yapay zekâ destekli kurumsal doküman ve süreç yönetim platformu.

## Mimari

- **Frontend:** React + Vite (UI)
- **Backend:** FastAPI + SQLite + `python-docx`
- **Seed:** `seed/DocPilot_AI_Dummy_QMS_Paketi.zip` → açılışta `data/documents` + SQLite
- **Provider:** `LocalDocumentProvider` (demo) / `SharePointDocumentProvider` (gelecek)

> Yapay zekâ önerir, insan onaylar, sistem her değişikliği kayıt altına alır.

## Kurulum

```bash
# Python bağımlılıkları
cd backend
python -m pip install -r requirements.txt
cd ..

# Node bağımlılıkları
npm install
```

## Çalıştırma

İki terminal:

```bash
# API (ZIP seed + SQLite + Word parse)
npm run dev:api

# UI
npm run dev
```

- UI: http://localhost:5173  
- API: http://127.0.0.1:8000/docs  

İlk API açılışında 21 Word dokümanı otomatik aktarılır.

## Demo komutu

Toplu Güncelleme ekranında:

> Tüm dokümanlarda 'Kalite Birimi' ifadesini 'Kalite Güvence Birimi' olarak değiştir.

Sistem aktif dokümanları tarar, öneri üretir; onay sonrası yeni revizyon `data/drafts` altına yazılır (üzerine yazma yok).
