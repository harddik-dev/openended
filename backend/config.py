"""
config.py — Central config loaded from .env
All modules import from here — never call os.getenv() directly elsewhere.
"""

import os
from dotenv import load_dotenv

load_dotenv()

# ── OpenAI ────────────────────────────────────────────────────────────────────
OPENAI_API_KEY   = os.getenv("OPENAI_API_KEY", "")
OPENAI_CONCURRENCY = int(os.getenv("OPENAI_CONCURRENCY", "5"))

# ── MongoDB ───────────────────────────────────────────────────────────────────
MONGODB_URI = os.getenv("MONGODB_URI", "mongodb://localhost:27017")

# ── ChromaDB ──────────────────────────────────────────────────────────────────
CHROMA_PERSIST_DIR = os.getenv("CHROMA_PERSIST_DIR", "./data/chroma")

# ── App ───────────────────────────────────────────────────────────────────────
MAX_UPLOAD_MB = int(os.getenv("MAX_UPLOAD_MB", "20"))
TMP_DIR       = os.getenv("TMP_DIR", "./tmp")

# ── OpenAI request headers (shared across modules) ────────────────────────────
OPENAI_HEADERS = {
    "Authorization": f"Bearer {OPENAI_API_KEY}",
    "Content-Type": "application/json",
}

# ── Ensure directories exist ──────────────────────────────────────────────────
os.makedirs(TMP_DIR,             exist_ok=True)
os.makedirs(CHROMA_PERSIST_DIR,  exist_ok=True)
