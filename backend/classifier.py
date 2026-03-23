"""
classifier.py — M4: GPT-4o citation intent classifier
Owner: Member 4 (NLP / Prompt Engineer)

Classifies each citation context window as:
  supporting  — citing paper confirms / extends the cited work
  contrasting — citing paper challenges / contradicts the cited work
  mentioning  — cited for background/context, no position taken

Design principles (from blueprint Section 6):
  - Rhetorical function, not sentiment
  - JSON mode enforced (guaranteed parseable output)
  - 9 few-shot examples covering all hard boundary cases
  - Confidence float returned; < 0.65 flagged as 'uncertain' in UI
  - Reasoning string returned for UI display and debugging
  - MongoDB cache keyed by md5(context) — never re-classify same window
  - asyncio.Semaphore caps concurrent OpenAI calls
  - tenacity retry on transient failures
"""

import asyncio
import hashlib
import json

import httpx
from tenacity import retry, wait_exponential, stop_after_attempt

import config

# ── Concurrency cap ───────────────────────────────────────────────────────────
_semaphore = asyncio.Semaphore(config.OPENAI_CONCURRENCY)

# ── System prompt ─────────────────────────────────────────────────────────────
SYSTEM_PROMPT = """You are an expert in scientific citation analysis.
Classify the rhetorical intent of a citation context window.

DEFINITIONS:
  SUPPORTING  — The citing paper provides evidence FOR the claim in the cited work.
                The citing paper replicates, confirms, or extends the cited result.
  CONTRASTING — The citing paper provides evidence AGAINST, challenges, or contradicts
                the cited claim. Includes partial disagreements.
  MENTIONING  — The cited work is referenced for background, context, or comparison
                WITHOUT the citing paper taking a position on its validity.

CRITICAL RULES:
- Classify by RHETORICAL FUNCTION, not positive/negative sentiment.
- A polite disagreement is still CONTRASTING.
- A critical confirmation is still SUPPORTING.
- Using a method is MENTIONING, not SUPPORTING.
- If no specific result is replicated, classify as MENTIONING.

OUTPUT — return ONLY valid JSON, no preamble:
{"classification": "supporting"|"contrasting"|"mentioning", "confidence": 0.0-1.0, "reasoning": "one sentence"}
"""

# ── 9 few-shot examples (Section 6.3) ─────────────────────────────────────────
FEW_SHOT_EXAMPLES = """
--- EXAMPLE S1 ---
Context: 'Our results are consistent with those of [Smith 2021], who found a 23% improvement under similar experimental conditions.'
Output: {"classification":"supporting","confidence":0.96,"reasoning":"Explicitly states consistency with cited results."}

--- EXAMPLE S2 (tricky: critical tone but still Supporting) ---
Context: 'Despite the methodological weaknesses noted in [Jones 2019], our independent replication confirms their primary finding of reduced latency.'
Output: {"classification":"supporting","confidence":0.87,"reasoning":"Confirms the core finding despite criticising the method."}

--- EXAMPLE S3 ---
Context: 'Building on the framework proposed by [Chen 2020], we extend their model to multi-modal inputs and demonstrate improved accuracy.'
Output: {"classification":"supporting","confidence":0.91,"reasoning":"Extends and validates the cited framework."}

--- EXAMPLE C1 ---
Context: 'Contrary to [Lee 2018], we find no significant effect of temperature on reaction rate under controlled conditions.'
Output: {"classification":"contrasting","confidence":0.97,"reasoning":"Presents empirical result that directly contradicts the cited claim."}

--- EXAMPLE C2 (tricky: polite tone but still Contrasting) ---
Context: 'While [Wang 2022] offers a compelling model, our data from a larger cohort suggest a more nuanced relationship than they describe.'
Output: {"classification":"contrasting","confidence":0.82,"reasoning":"New data challenges the completeness of the cited model."}

--- EXAMPLE C3 (partial disagreement counts) ---
Context: 'We confirm the direction of the effect reported by [Kim 2021] but find the magnitude to be significantly smaller in our population.'
Output: {"classification":"contrasting","confidence":0.78,"reasoning":"Partially contradicts the cited magnitude while confirming direction."}

--- EXAMPLE M1 ---
Context: 'Several prior studies [Adams 2017, Baker 2019, Chen 2020] have examined this phenomenon in clinical settings.'
Output: {"classification":"mentioning","confidence":0.94,"reasoning":"Cited for background context only; no position taken."}

--- EXAMPLE M2 (tricky: comparative without taking a position) ---
Context: 'Unlike the approach of [Taylor 2020], which focuses on static datasets, our method operates on streaming data.'
Output: {"classification":"mentioning","confidence":0.80,"reasoning":"Cited for methodological comparison; no claim made about its validity."}

--- EXAMPLE M3 (tricky: uses cited method but neither confirms nor refutes it) ---
Context: 'We employ the scoring metric introduced by [Park 2016] to evaluate our baseline.'
Output: {"classification":"mentioning","confidence":0.88,"reasoning":"Adopts the tool without making a claim about its underlying findings."}
"""


# ── Main classify function ────────────────────────────────────────────────────
@retry(wait=wait_exponential(min=1, max=10), stop=stop_after_attempt(3))
async def classify_citation(
    context: str,
    http_client: httpx.AsyncClient,
    db,                             # Motor AsyncIOMotorDatabase
) -> dict:
    """
    Classify a single citation context window.

    Args:
        context:     The 2–3 sentence context string around the citation.
        http_client: Shared httpx async client (passed in to avoid recreation).
        db:          Motor database instance for cache read/write.

    Returns:
        Dict with keys: classification, confidence, reasoning
    """
    # ── Cache check ───────────────────────────────────────────────────────────
    cache_key = hashlib.md5(context.encode()).hexdigest()
    cached = await db["cache"].find_one({"key": cache_key})
    if cached:
        return cached["result"]

    # ── OpenAI call ───────────────────────────────────────────────────────────
    async with _semaphore:
        payload = {
            "model": "gpt-4o",
            "max_tokens": 150,
            "response_format": {"type": "json_object"},
            "messages": [
                {"role": "system", "content": SYSTEM_PROMPT},
                {
                    "role": "user",
                    "content": (
                        f"{FEW_SHOT_EXAMPLES}\n\n"
                        f"Now classify:\nContext: '{context}'\nOutput:"
                    ),
                },
            ],
        }

        resp = await http_client.post(
            "https://api.openai.com/v1/chat/completions",
            headers=config.OPENAI_HEADERS,
            json=payload,
            timeout=30,
        )
        resp.raise_for_status()
        result = json.loads(resp.json()["choices"][0]["message"]["content"])

    # ── Cache write ───────────────────────────────────────────────────────────
    await db["cache"].insert_one({"key": cache_key, "result": result})

    return result
