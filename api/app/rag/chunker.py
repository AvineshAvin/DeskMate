from dataclasses import dataclass
from pathlib import Path
import re


@dataclass(frozen=True)
class PolicyChunk:
    document: str
    section: str
    content: str


_HEADING_RE = re.compile(r"^##\s+(.+)$", re.MULTILINE)
_TITLE_RE = re.compile(r"^#\s+(.+)$", re.MULTILINE)


def chunk_markdown_file(path: Path) -> list[PolicyChunk]:
    """Split a policy markdown file into chunks by level-2 (##) headings."""
    raw = path.read_text(encoding="utf-8").strip()
    if not raw:
        return []

    title_match = _TITLE_RE.search(raw)
    document_name = title_match.group(1).strip() if title_match else path.stem.replace("_", " ").title()

    matches = list(_HEADING_RE.finditer(raw))
    if not matches:
        return [PolicyChunk(document=document_name, section="Overview", content=raw)]

    chunks: list[PolicyChunk] = []
    for idx, match in enumerate(matches):
        section = match.group(1).strip()
        start = match.end()
        end = matches[idx + 1].start() if idx + 1 < len(matches) else len(raw)
        body = raw[start:end].strip()
        if body:
            chunks.append(PolicyChunk(document=document_name, section=section, content=body))
    return chunks


def load_all_policy_chunks(policies_dir: Path) -> list[PolicyChunk]:
    """Load and chunk all markdown policy files in sorted order."""
    all_chunks: list[PolicyChunk] = []
    for md_file in sorted(policies_dir.glob("*.md")):
        all_chunks.extend(chunk_markdown_file(md_file))
    return all_chunks
