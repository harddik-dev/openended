
import json
from typing import AsyncGenerator

import httpx
from fastapi import APIRouter, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

import config
from rag.chroma_manager import query_chunks
from rag.chunker import embed_query

router = APIRouter()

# ── Grounding prompt ──────────────────────────────────────────────────────────
RAG_SYSTEM = """You are a precise research assistant for the uploaded scientific paper.
Answer questions ONLY using the document excerpts provided below.

STRICT RULES:
1. If the answer is not in the excerpts, respond exactly:
   "This information is not covered in the provided document."
2. Always cite which chunk(s) you used: e.g., [Chunk 2, Chunk 4].
3. Do NOT use any knowledge from outside the document.
4. Do NOT invent statistics, names, or claims.

DOCUMENT EXCERPTS:
{excerpts}
"""

# ── Request schema ────────────────────────────────────────────────────────────
class ChatRequest(BaseModel):
    session_id: str
    message:    str
    history:    list[dict] = []   # Last N turns: [{"role": "user"|"assistant", "content": "..."}]


# ── Endpoint ──────────────────────────────────────────────────────────────────
@router.post("/chat", tags=["M3 — RAG Chat"])
async def chat(req: ChatRequest, request: Request):
    """
    Streaming RAG chat endpoint.
    Returns Server-Sent Events (SSE) — frontend uses EventSource to consume.

    Token format:  data: {"token": "..."}\n\n
    Done signal:   data: [DONE]\n\n
    """
    chroma = request.app.state.chroma

    # 1. Embed the user query
    async with httpx.AsyncClient() as client:
        q_vector = await embed_query(req.message, client)

    # 2. Retrieve top-5 chunks from ChromaDB
    try:
        chunks = query_chunks(chroma, req.session_id, q_vector, n_results=8)
    except Exception:
        chunks = []

    # 3. Fallback if no chunks found (collection not ready or empty)
    if not chunks:
        async def _empty():
            yield "data: This information is not covered in the provided document.\n\n"
            yield "data: [DONE]\n\n"
        return StreamingResponse(_empty(), media_type="text/event-stream")

    # 4. Build grounded system prompt
    excerpts = "\n\n".join(
        f"[Chunk {i + 1}]\n{chunk}" for i, chunk in enumerate(chunks)
    )
    system_prompt = RAG_SYSTEM.format(excerpts=excerpts)

    # 5. Assemble message list (system + last 5 history turns + current question)
    messages = [{"role": "system", "content": system_prompt}]
    for turn in req.history[-5:]:
        messages.append(turn)
    messages.append({"role": "user", "content": req.message})

    # 6. Stream GPT-4o response
    async def _token_stream() -> AsyncGenerator[str, None]:
        payload = {
            "model":      "gpt-4o",
            "max_tokens": 1000,
            "stream":     True,
            "messages":   messages,
        }
        async with httpx.AsyncClient(timeout=60) as client:
            async with client.stream(
                "POST",
                "https://api.openai.com/v1/chat/completions",
                headers=config.OPENAI_HEADERS,
                json=payload,
            ) as resp:
                async for line in resp.aiter_lines():
                    if not line.startswith("data: "):
                        continue
                    data = line[6:]
                    if data == "[DONE]":
                        yield "data: [DONE]\n\n"
                        return
                    try:
                        delta = json.loads(data)["choices"][0]["delta"].get("content", "")
                        if delta:
                            yield f"data: {json.dumps({'token': delta})}\n\n"
                    except Exception:
                        pass

    return StreamingResponse(_token_stream(), media_type="text/event-stream")
