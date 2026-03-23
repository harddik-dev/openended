
import httpx
from langchain_text_splitters import RecursiveCharacterTextSplitter

import config
from rag.chroma_manager import add_chunks

# ── Splitter (module-level singleton — no need to recreate per call) ───────────
_splitter = RecursiveCharacterTextSplitter(
    chunk_size=512,
    chunk_overlap=128,
)


async def _embed_texts(texts: list[str], client: httpx.AsyncClient) -> list[list[float]]:
    """
    Embed a list of texts in a single batched OpenAI API call.
    Using text-embedding-3-small: 1536-dim, $0.02/1M tokens.

    Args:
        texts:  List of text strings to embed.
        client: Shared httpx async client.

    Returns:
        List of embedding vectors (each is a list of 1536 floats).
    """
    payload = {
        "model": "text-embedding-3-small",
        "input": texts,
    }
    resp = await client.post(
        "https://api.openai.com/v1/embeddings",
        headers=config.OPENAI_HEADERS,
        json=payload,
        timeout=60,
    )
    resp.raise_for_status()
    return [item["embedding"] for item in resp.json()["data"]]


async def embed_query(query: str, client: httpx.AsyncClient) -> list[float]:
    """
    Embed a single query string (used at chat time).

    Args:
        query:  User's question string.
        client: Shared httpx async client.

    Returns:
        Single embedding vector (list of 1536 floats).
    """
    embeddings = await _embed_texts([query], client)
    return embeddings[0]


async def chunk_and_embed(
    session_id: str,
    markdown_text: str,
    chroma,
) -> int:
    """
    Split markdown text into chunks, embed them, and store in ChromaDB.
    Called as Task B in the upload pipeline.

    Args:
        session_id:    Session UUID — used to namespace the ChromaDB collection.
        markdown_text: Full paper text as Markdown string.
        chroma:        ChromaDB PersistentClient instance.

    Returns:
        Number of chunks stored.
    """
    chunks = _splitter.split_text(markdown_text)

    async with httpx.AsyncClient() as client:
        embeddings = await _embed_texts(chunks, client)

    add_chunks(chroma, session_id, chunks, embeddings)
    return len(chunks)
