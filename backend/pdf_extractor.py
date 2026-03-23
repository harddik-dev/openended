def extract_markdown(filepath: str) -> str:
    try:
        import pymupdf4llm
        markdown_text = pymupdf4llm.to_markdown(filepath)
    except Exception as e:
        raise RuntimeError(f"PDF parsing failed: {e}") from e

    word_count = len(markdown_text.split())
    if word_count < 200:
        raise ValueError(
            f"PDF appears to be image-based or empty ({word_count} words extracted). "
            "Please upload a text-layer PDF."
        )

    return markdown_text
