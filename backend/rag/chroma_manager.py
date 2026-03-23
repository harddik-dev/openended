"""
rag/chroma_manager.py — M3: ChromaDB collection CRUD
Owner: Member 3 (RAG Specialist)

Thin wrapper around ChromaDB that enforces the naming convention:
  collection name = "col_{session_id}"

This prevents accidental collection collisions and makes cleanup trivial.
"""

import chromadb


def get_collection(chroma: chromadb.PersistentClient, session_id: str):
    """Get an existing ChromaDB collection for a session."""
    return chroma.get_collection(f"col_{session_id}")


def get_or_create_collection(chroma: chromadb.PersistentClient, session_id: str):
    """Get or create a ChromaDB collection for a session."""
    return chroma.get_or_create_collection(f"col_{session_id}")


def delete_collection(chroma: chromadb.PersistentClient, session_id: str):
    """Delete a session's ChromaDB collection (cleanup after 2h)."""
    try:
        chroma.delete_collection(f"col_{session_id}")
    except Exception:
        pass  # Already deleted or never created — fine


def add_chunks(
    chroma: chromadb.PersistentClient,
    session_id: str,
    chunks: list[str],
    embeddings: list[list[float]],
):
    """
    Store text chunks and their embeddings in ChromaDB.

    Args:
        chroma:     ChromaDB persistent client.
        session_id: Session UUID — used as collection namespace.
        chunks:     List of text chunk strings.
        embeddings: Corresponding list of embedding vectors.
    """
    col = get_or_create_collection(chroma, session_id)
    col.add(
        ids=[f"chunk_{i}" for i in range(len(chunks))],
        documents=chunks,
        embeddings=embeddings,
    )


def query_chunks(
    chroma: chromadb.PersistentClient,
    session_id: str,
    query_embedding: list[float],
    n_results: int = 5,
) -> list[str]:
    """
    Retrieve the top-k most semantically similar chunks.

    Args:
        chroma:          ChromaDB persistent client.
        session_id:      Session UUID.
        query_embedding: Embedded query vector (1536-dim for text-embedding-3-small).
        n_results:       Number of chunks to return (default 5).

    Returns:
        List of chunk text strings, ordered by similarity.
    """
    col     = get_collection(chroma, session_id)
    results = col.query(query_embeddings=[query_embedding], n_results=n_results)
    return results["documents"][0]
