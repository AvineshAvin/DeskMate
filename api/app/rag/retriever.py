from dataclasses import dataclass
import psycopg

from app.config import settings
from app.rag.embedder import embed_text


@dataclass(frozen=True)
class RetrievedPassage:
    document: str
    section: str
    content: str
    similarity: float

    @property
    def citation(self) -> str:
        return f"[{self.document} § {self.section}]"


def retrieve_policy_passages(
    query: str,
    top_k: int = 4,
    threshold: float | None = None,
) -> list[RetrievedPassage]:
    """Retrieve policy passages above the similarity threshold using pgvector cosine similarity."""
    min_sim = settings.rag_similarity_threshold if threshold is None else threshold
    query_vec = embed_text(query, task_type="RETRIEVAL_QUERY")
    vec_literal = "[" + ",".join(f"{v:.8f}" for v in query_vec) + "]"

    with psycopg.connect(settings.database_url) as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT document, section, content, 1 - (embedding <=> %s::vector) AS similarity
                FROM policy_chunks
                ORDER BY embedding <=> %s::vector
                LIMIT %s
                """,
                (vec_literal, vec_literal, top_k),
            )
            rows = cur.fetchall()

    passages = [
        RetrievedPassage(
            document=row[0],
            section=row[1],
            content=row[2],
            similarity=float(row[3]),
        )
        for row in rows
        if float(row[3]) >= min_sim
    ]
    return passages
