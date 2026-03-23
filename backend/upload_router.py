import asyncio
import time
import uuid

import httpx
from fastapi import APIRouter, BackgroundTasks, File, HTTPException, Request, UploadFile

import config
from citation_extractor import extract_citations
from classifier import classify_citation
from pdf_extractor import extract_markdown
from rag.chunker import chunk_and_embed

router = APIRouter()

async def _task_a_classify(session_id: str, markdown_text: str, db):
    raw_citations = extract_citations(markdown_text)
    total = len(raw_citations)

    await db["documents"].update_one(
        {"session_id": session_id},
        {"$set": {"status": "classifying", "total": total, "done": 0}},
    )

    classified = []
    async with httpx.AsyncClient() as client:
        for idx, cit in enumerate(raw_citations):
            try:
                result = await classify_citation(cit["context_window"], client, db)
                classified.append({
                    **cit,
                    "classification": result.get("classification", "mentioning"),
                    "confidence":     result.get("confidence", 0.5),
                    "reasoning":      result.get("reasoning", ""),
                    "page_number":    0,
                })
            except Exception as exc:
                classified.append({
                    **cit,
                    "classification": "mentioning",
                    "confidence":     0.5,
                    "reasoning":      f"Classification error: {exc}",
                    "page_number":    0,
                })

            await db["documents"].update_one(
                {"session_id": session_id},
                {"$set": {"done": idx + 1}},
            )

    summary = {
        "supporting":  sum(1 for c in classified if c["classification"] == "supporting"),
        "contrasting": sum(1 for c in classified if c["classification"] == "contrasting"),
        "mentioning":  sum(1 for c in classified if c["classification"] == "mentioning"),
    }

    await db["documents"].update_one(
        {"session_id": session_id},
        {"$set": {"status": "complete", "citations": classified, "summary": summary}},
    )


async def _task_b_embed(session_id: str, markdown_text: str, db, chroma):
    """
    Task B — Chunking + embedding → ChromaDB.
    Runs concurrently with Task A.
    """
    await chunk_and_embed(session_id, markdown_text, chroma)


async def _run_pipeline(session_id: str, filepath: str, db, chroma):
    """
    Shared pipeline: extract PDF → fan out to Task A + Task B.
    Both tasks consume the same markdown_text; PDF is never processed twice.
    """
    try:
        markdown_text = extract_markdown(filepath)
    except Exception as exc:
        await db["documents"].update_one(
            {"session_id": session_id},
            {"$set": {"status": "error", "error": str(exc)}},
        )
        return

    # Run both tasks concurrently
    await asyncio.gather(
        _task_a_classify(session_id, markdown_text, db),
        _task_b_embed(session_id, markdown_text, db, chroma),
    )


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.post("/upload", tags=["M2 — Upload"])
async def upload(
    request: Request,
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
):
    """
    Accept a PDF upload, validate it, and start the background pipeline.
    Returns session_id immediately — client polls /status to track progress.
    """
    if not file.filename.endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are accepted.")

    content = await file.read()
    if len(content) > config.MAX_UPLOAD_MB * 1024 * 1024:
        raise HTTPException(
            status_code=400,
            detail=f"File exceeds {config.MAX_UPLOAD_MB} MB limit.",
        )

    # Save to tmp
    session_id = str(uuid.uuid4())
    filepath   = f"{config.TMP_DIR}/{session_id}.pdf"
    with open(filepath, "wb") as f:
        f.write(content)

    # Insert initial document record
    db     = request.app.state.db
    chroma = request.app.state.chroma

    await db["documents"].insert_one({
        "session_id": session_id,
        "filename":   file.filename,
        "status":     "processing",
        "total":      0,
        "done":       0,
        "citations":  [],
        "summary":    {},
        "created_at": time.time(),
    })

    # Fire background pipeline — returns immediately
    background_tasks.add_task(_run_pipeline, session_id, filepath, db, chroma)

    return {"session_id": session_id, "status": "processing"}


@router.get("/status/{session_id}", tags=["M2 — Upload"])
async def get_status(session_id: str, request: Request):
    """
    Poll processing progress.
    Returns: status, done (citations classified so far), total (citations found).
    """
    db  = request.app.state.db
    doc = await db["documents"].find_one({"session_id": session_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Session not found.")

    return {
        "status": doc.get("status"),
        "done":   doc.get("done", 0),
        "total":  doc.get("total", 0),
    }


@router.get("/citations/{session_id}", tags=["M2 — Upload"])
async def get_citations(session_id: str, request: Request):
    """
    Fetch the full classified citations list and summary counts.
    Only call this once status == 'complete'.
    """
    db  = request.app.state.db
    doc = await db["documents"].find_one({"session_id": session_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Session not found.")

    return {
        "citations": doc.get("citations", []),
        "summary":   doc.get("summary",   {}),
        "filename":  doc.get("filename",  ""),
    }
