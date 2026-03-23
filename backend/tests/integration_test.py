"""
tests/integration_test.py — Scite-Mini end-to-end smoke test.

Usage:
    python tests/integration_test.py                        # uses tests/sample_paper.pdf
    python tests/integration_test.py path/to/paper.pdf      # custom PDF
"""

import sys
import time
import json
import httpx

BASE     = "http://localhost:8000"
TEST_PDF = sys.argv[1] if len(sys.argv) > 1 else "tests/sample_paper.pdf"
TIMEOUT  = 180


def colour(code, msg):
    colours = {"green": "\033[92m", "red": "\033[91m", "yellow": "\033[93m", "reset": "\033[0m"}
    return f"{colours.get(code,'')}{msg}{colours['reset']}"

def ok(msg):   print(colour("green",  f"  ✓  {msg}"))
def fail(msg): print(colour("red",    f"  ✗  {msg}")); sys.exit(1)
def info(msg): print(colour("yellow", f"  …  {msg}"))


def test_full_pipeline():
    print("\n── Scite-Mini Integration Test ──────────────────────────\n")

    # 0. Health
    info("Checking /api/health …")
    r = httpx.get(f"{BASE}/api/health", timeout=10)
    assert r.status_code == 200, f"Health check failed: {r.status_code}"
    ok(f"Backend healthy  ({r.json()})")

    # 1. Upload
    info(f"Uploading {TEST_PDF} …")
    try:
        with open(TEST_PDF, "rb") as f:
            r = httpx.post(f"{BASE}/api/upload", files={"file": f}, timeout=30)
    except FileNotFoundError:
        fail(f"Test PDF not found: {TEST_PDF}")

    assert r.status_code == 200, f"Upload failed: {r.status_code} {r.text}"
    sid = r.json().get("session_id")
    assert sid, "No session_id in upload response"
    ok(f"Upload OK  session_id={sid}")

    # 2. Poll until complete
    info("Polling /api/status …")
    deadline = time.time() + TIMEOUT
    while time.time() < deadline:
        s      = httpx.get(f"{BASE}/api/status/{sid}", timeout=10).json()
        status = s.get("status")
        done   = s.get("done", 0)
        total  = s.get("total", 0)
        print(f"\r     status={status:<12}  {done}/{total} citations", end="", flush=True)
        if status == "complete": print(); ok(f"Pipeline complete  ({done} citations)"); break
        if status == "error":    print(); fail("Pipeline reported error status")
        time.sleep(3)
    else:
        fail(f"Pipeline did not complete within {TIMEOUT}s")

    # 3. Validate citations
    info("Fetching /api/citations …")
    data      = httpx.get(f"{BASE}/api/citations/{sid}", timeout=10).json()
    citations = data.get("citations", [])
    assert len(citations) > 0, "No citations found"
    ok(f"Citations returned: {len(citations)}")

    valid_classes = {"supporting", "contrasting", "mentioning"}
    for i, c in enumerate(citations):
        assert c.get("classification") in valid_classes, f"Citation {i}: bad class"
        assert 0 <= c.get("confidence", -1) <= 1,        f"Citation {i}: bad confidence"
    ok("All citation schemas valid")

    summary = data.get("summary", {})
    ok(f"Summary: {summary}")

    # 4. Chat
    info("Testing /api/chat …")
    r = httpx.post(
        f"{BASE}/api/chat",
        json={"session_id": sid, "message": "What is the main contribution?", "history": []},
        timeout=60,
    )
    assert r.status_code == 200, f"Chat failed: {r.status_code}"
    full_text = ""
    for line in r.text.splitlines():
        if line.startswith("data: "):
            raw = line[6:].strip()
            if raw == "[DONE]": break
            try: full_text += json.loads(raw).get("token", "")
            except: full_text += raw
    assert len(full_text) > 20, f"Chat response too short"
    ok(f"Chat answered  ({len(full_text)} chars)")

    print()
    print(colour("green", "── ALL TESTS PASSED ─────────────────────────────────────\n"))


if __name__ == "__main__":
    test_full_pipeline()
