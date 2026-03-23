"""
citation_extractor.py — M5: Regex-based citation extraction
Owner: Member 5 (Integrator)

Extracts in-text citation markers and their surrounding context windows
from Markdown text produced by pdf_extractor.py.

Supported formats:
  - Numeric:  [1], [24], [1, 2, 3]
  - Author:   (Smith, 2021), (Jones et al., 2019)
"""

import re
from typing import List, Dict

# ── Patterns ──────────────────────────────────────────────────────────────────
PATTERNS = [
    re.compile(r'\[\d+(?:,\s*\d+)*\]'),                          # [1], [1, 2]
    re.compile(r'\([A-Z][a-z]+(?:\s+et\s+al\.?)?,?\s*\d{4}\)'), # (Smith, 2021)
]

CONTEXT_SENTENCES_BEFORE = 1
CONTEXT_SENTENCES_AFTER  = 2
MAX_CONTEXT_CHARS        = 600


def _split_sentences(text: str) -> List[str]:
    """Split text into sentences on . ! ? boundaries."""
    return re.split(r'(?<=[.!?])\s+', text)


def extract_citations(markdown_text: str) -> List[Dict]:
    """
    Scan Markdown text for citation markers and return context windows.

    Args:
        markdown_text: Full paper text as Markdown string.

    Returns:
        List of dicts with keys:
          ref_id        — The citation marker, e.g. "[24]"
          cited_work    — Same as ref_id (enriched later if needed)
          context_window — 2–3 sentence window around the citation
    """
    sentences = _split_sentences(markdown_text)
    results   = []
    seen      = set()

    for i, sentence in enumerate(sentences):
        for pattern in PATTERNS:
            for match in pattern.finditer(sentence):
                ref_id = match.group(0)

                # Deduplicate — each unique ref_id classified once
                if ref_id in seen:
                    continue
                seen.add(ref_id)

                # Extract surrounding context window
                start   = max(0, i - CONTEXT_SENTENCES_BEFORE)
                end     = min(len(sentences), i + CONTEXT_SENTENCES_AFTER + 1)
                context = " ".join(sentences[start:end])

                results.append({
                    "ref_id":         ref_id,
                    "cited_work":     ref_id,
                    "context_window": context[:MAX_CONTEXT_CHARS],
                })

    return results
