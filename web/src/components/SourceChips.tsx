import { useState } from "react";
import { FileText } from "lucide-react";
import { SourcePassage } from "../types";

interface SourceChipsProps {
  sources: SourcePassage[];
  onSelect: (src: SourcePassage) => void;
}

export function SourceChips({ sources, onSelect }: SourceChipsProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (!sources.length) return null;

  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {sources.map((src, idx) => (
        <div
          key={`${src.citation}-${idx}`}
          className="relative"
          onMouseEnter={() => setHoveredIdx(idx)}
          onMouseLeave={() => setHoveredIdx(null)}
        >
          <button
            type="button"
            onClick={() => onSelect(src)}
            className="inline-flex items-center gap-1.5 rounded-sm border border-line-subtle bg-surface px-2.5 py-1 font-mono text-[11px] text-ink-secondary transition hover:border-lime/50 hover:text-lime"
          >
            <FileText className="h-3 w-3 text-lime" />
            <span>{src.citation}</span>
          </button>

          {hoveredIdx === idx && (
            <div className="pointer-events-none absolute bottom-full left-0 z-30 mb-2 hidden w-72 rounded-lg border border-line-strong bg-elevated p-3 shadow-floating sm:block">
              <div className="flex items-center justify-between font-mono text-[10px] text-lime">
                <span className="truncate">{src.document}</span>
                <span>score {src.similarity.toFixed(2)}</span>
              </div>
              <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-ink-secondary">
                {src.content.replace(/\*\*/g, "").replace(/`/g, "")}
              </p>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
