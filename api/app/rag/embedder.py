from google import genai
from google.genai import types

from app.config import settings


def get_genai_client() -> genai.Client:
    if not settings.gemini_api_key:
        raise RuntimeError("GEMINI_API_KEY is not configured")
    return genai.Client(api_key=settings.gemini_api_key)


def embed_text(text: str, task_type: str = "RETRIEVAL_DOCUMENT") -> list[float]:
    """Embed a single text string into a 768-dim vector using gemini-embedding-001."""
    client = get_genai_client()
    response = client.models.embed_content(
        model=settings.embedding_model,
        contents=text,
        config=types.EmbedContentConfig(
            output_dimensionality=settings.embedding_dim,
            task_type=task_type,
        ),
    )
    return list(response.embeddings[0].values)
