from contextlib import asynccontextmanager
import chromadb
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient

from upload_router import router as upload_router
from rag.chat_router import router as chat_router
import config

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Initialise DB connections on startup, close on shutdown."""

    app.state.mongo_client = AsyncIOMotorClient(config.MONGODB_URI)
    app.state.db = app.state.mongo_client["scitemini"]

    app.state.chroma = chromadb.PersistentClient(path=config.CHROMA_PERSIST_DIR)

    print("✅ MongoDB + ChromaDB connected")
    yield

    app.state.mongo_client.close()
    print("🔌 Connections closed")

app = FastAPI(
    title="Scite-Mini API",
    version="2.0",
    description="Citation intent classification + RAG research assistant",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(upload_router, prefix="/api")   # M2
app.include_router(chat_router,   prefix="/api")   # M3


@app.get("/api/health", tags=["System"])
async def health():
    return {"status": "ok", "version": "2.0"}
