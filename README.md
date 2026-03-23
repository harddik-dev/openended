# Scite-Mini 🔬

> Citation intent classification + RAG research assistant — built in 7 days.

Scite-Mini reproduces the core intelligence of [scite.ai](https://scite.ai): every in-text citation in your PDF is classified as **Supporting**, **Contrasting**, or **Mentioning** using GPT-4o few-shot prompting. A second module lets you chat with the paper via a RAG pipeline backed by ChromaDB.

---

## ✨ Features

| Module | What it does |
|--------|-------------|
| **Citation Analytics** | Extracts every citation, classifies rhetorical intent, renders donut chart + sortable table |
| **RAG Chat** | Answers questions grounded strictly in the uploaded document with chunk-level source attribution |
| **Streaming** | GPT-4o tokens stream to the UI in real time via SSE |
| **Dark Mode** | Ships dark by default, toggle available |
| **Cost-safe** | MongoDB cache ensures the same context window is never re-classified |

---

## 🗂 Project Structure

```
scite-mini/
├── backend/
│   ├── main.py               ← FastAPI app (all routes + pipeline)
│   ├── requirements.txt
│   ├── integration_test.py   ← End-to-end smoke test
│   ├── evaluate.py           ← Classification accuracy evaluator
│   ├── render.yaml           ← One-click Render deploy
│   ├── .env.example
│   └── tests/
│       └── gold_standard.json
└── frontend/
    ├── src/
    │   ├── app/
    │   │   ├── layout.tsx
    │   │   ├── page.tsx      ← Main app shell
    │   │   └── globals.css
    │   ├── components/
    │   │   ├── UploadZone.tsx
    │   │   ├── ProcessingStatus.tsx
    │   │   ├── DonutChart.tsx
    │   │   ├── CitationTable.tsx
    │   │   └── ChatPanel.tsx
    │   └── lib/
    │       └── api.ts        ← Typed API client
    ├── package.json
    ├── tailwind.config.js
    ├── next.config.js
    ├── vercel.json
    └── .env.local.example
```

---

## 🚀 Quick Start (Local)

### Prerequisites

- Python 3.11+
- Node.js 18+
- [MongoDB Atlas](https://cloud.mongodb.com) free M0 cluster
- OpenAI API key with GPT-4o access

### 1 — Backend

```bash
cd backend

# Install dependencies
pip install -r requirements.txt

# Configure environment
cp .env.example .env
# Edit .env and fill in OPENAI_API_KEY and MONGODB_URI

# Start the server
uvicorn main:app --reload --port 8000
```

The API will be live at `http://localhost:8000`.  
Interactive docs: `http://localhost:8000/docs`

### 2 — Frontend

```bash
cd frontend

# Install dependencies
npm install

# Configure environment
cp .env.local.example .env.local
# NEXT_PUBLIC_API_URL=http://localhost:8000  (already set)

# Start dev server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## 🔑 Environment Variables

### Backend (`backend/.env`)

| Variable | Description | Required |
|----------|-------------|----------|
| `OPENAI_API_KEY` | Your OpenAI API key | ✅ |
| `MONGODB_URI` | MongoDB Atlas connection string | ✅ |
| `CHROMA_PERSIST_DIR` | ChromaDB storage path (default: `./data/chroma`) | — |
| `MAX_UPLOAD_MB` | Max PDF size in MB (default: `20`) | — |
| `OPENAI_CONCURRENCY` | Max concurrent GPT-4o calls (default: `5`) | — |

### Frontend (`frontend/.env.local`)

| Variable | Description |
|----------|-------------|
| `NEXT_PUBLIC_API_URL` | Backend URL (default: `http://localhost:8000`) |

---

## 🧪 Testing

### Integration test (requires running backend)

```bash
cd backend

# Add a sample PDF first
mkdir -p tests
# Copy any arXiv PDF to tests/sample_paper.pdf

python integration_test.py
# or: python integration_test.py path/to/your/paper.pdf
```

### Classification evaluation

```bash
cd backend

# Uses the 9-example gold standard fixture
python evaluate.py tests/gold_standard.json

# Add your own labelled citations to tests/gold_standard.json
# Target: Macro F1 > 0.75 across all three classes
```

---

## ☁️ Deployment

### Backend → Render

1. Push `backend/` to a GitHub repo
2. Go to [render.com](https://render.com) → **New Web Service** → connect repo
3. Set **Build Command**: `pip install -r requirements.txt`
4. Set **Start Command**: `uvicorn main:app --host 0.0.0.0 --port $PORT`
5. Add environment variables in the Render dashboard
6. Deploy — Render auto-deploys on every push to `main`

> ⚠️ **Cold starts**: Render free tier sleeps after 15 min. Send a `/api/health` request ~60s before your demo to wake it.

### Frontend → Vercel

1. Push `frontend/` to GitHub
2. Go to [vercel.com](https://vercel.com) → **New Project** → import repo
3. Add `NEXT_PUBLIC_API_URL` = your Render backend URL
4. Deploy — Vercel auto-builds on every push

---

## 💰 API Cost Estimates

| Operation | Tokens | Est. cost |
|-----------|--------|-----------|
| Classify 50 citations | ~75k input + ~5k output | ~$0.24 |
| Embed ~120 chunks | ~60k input | ~$0.001 |
| 10 RAG chat turns | ~30k in + ~5k out | ~$0.12 |
| **Total per paper** | ~170k | **~$0.36** |

A **$20 OpenAI credit** covers ~55 full test runs. Set a hard limit at `platform.openai.com/account/limits`.

MongoDB caching ensures the same context window is never re-classified — practical cost is much lower.

---

## 🗺 API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/health` | Health check |
| `POST` | `/api/upload` | Upload PDF, returns `session_id` |
| `GET` | `/api/status/{id}` | Poll processing status |
| `GET` | `/api/citations/{id}` | Fetch classified citations + summary |
| `POST` | `/api/chat` | Streaming RAG chat (SSE) |

Full interactive docs: `http://localhost:8000/docs`

---

## ⚠️ Known Limitations

- **Multi-column PDFs**: Complex layouts (two-column academic PDFs) may cause extraction artefacts. Use arXiv-format single-column PDFs for best results.
- **Image-based PDFs**: Scanned papers with no text layer will fail. The system rejects PDFs with < 200 words per page.
- **Citation regex coverage**: Handles `[N]` and `(Author, Year)` formats. Footnote-style citations (e.g. ¹) are not captured.
- **ChromaDB on Render free tier**: Uses ephemeral storage — collections reset on restart. Fine for demo; add a Render Disk for production.
- **Multi-citation windows**: A sentence citing 3+ papers receives a single aggregate classification.

---

## 📋 Demo-Day Checklist

- [ ] Hero PDF uploaded and cached in MongoDB the night before
- [ ] Render backend warmed up (health ping 60s before demo)
- [ ] Vercel frontend pointing to live Render URL
- [ ] Demo script rehearsed with timing
- [ ] Backup screenshots prepared for every demo step
- [ ] OpenAI credits checked at `platform.openai.com/usage`
- [ ] Local dev servers running as fallback

---

## 🏗 Built With

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 14, Tailwind CSS, Recharts, react-pdf |
| Backend | FastAPI, Pydantic v2, Motor (async MongoDB) |
| AI | GPT-4o (classification + RAG), text-embedding-3-small |
| Vector DB | ChromaDB (persistent local) |
| Database | MongoDB Atlas M0 |
| Deployment | Vercel (frontend), Render (backend) |

---

*Scite-Mini · University Lab Sprint · 7-day build · Team of Five*
