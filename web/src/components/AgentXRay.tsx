import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Database,
  FileSearch,
  ShieldAlert,
  X,
} from "lucide-react";
import { RedactionTag, TraceEvent } from "../types";

interface AgentXRayProps {
  traces: TraceEvent[];
  redactions: RedactionTag[];
  isRunning: boolean;
  onClose?: () => void;
}

const NODE_META: Record<string, { label: string; short: string }> = {
  pii_redaction: { label: "PII Redaction", short: "PII" },
  injection_guard: { label: "Injection Guard", short: "INJ" },
  scope_guard: { label: "Scope Guard", short: "SCOPE" },
  router: { label: "Intent Router", short: "ROUTE" },
  policy_rag: { label: "Policy RAG", short: "RAG" },
  mcp_tools: { label: "MCP Tools", short: "MCP" },
  grounded_answer: { label: "Grounded Answer", short: "ANS" },
  output_guard: { label: "Output Guard", short: "OUT" },
};

export function AgentXRay({ traces, redactions, isRunning, onClose }: AgentXRayProps) {
  const prefersReduced = useReducedMotion();
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  const totalMs = traces.reduce((acc, t) => acc + (t.duration_ms || 0), 0);
  const hasBlocked = traces.some((t) => t.status === "blocked");

  const preBranch = traces.filter((t) =>
    ["pii_redaction", "injection_guard", "scope_guard", "router"].includes(t.node)
  );
  const ragNode = traces.find((t) => t.node === "policy_rag");
  const mcpNode = traces.find((t) => t.node === "mcp_tools");
  const postBranch = traces.filter((t) =>
    ["grounded_answer", "output_guard"].includes(t.node)
  );

  function renderNode(t: TraceEvent, idx: number, compact = false) {
    const isBlocked = t.status === "blocked";
    const isWarn = t.status === "warning";
    const isSelected = selectedIdx === idx;
    const meta = NODE_META[t.node] ?? { label: t.node, short: t.node };

    return (
      <div key={`${t.node}-${idx}`} className="relative">
        <button
          type="button"
          onClick={() => setSelectedIdx(isSelected ? null : idx)}
          className={`w-full rounded-md border text-left transition ${
            compact ? "p-2.5" : "p-3"
          } ${
            isBlocked
              ? "border-status-error/60 bg-status-error/10 shadow-errorGlow"
              : isWarn
                ? "border-status-warn/50 bg-status-warn/10"
                : isSelected
                  ? "border-lime/50 bg-elevated"
                  : "border-line-subtle bg-elevated/70 hover:border-line-strong"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {isBlocked ? (
                <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-status-error" />
              ) : isWarn ? (
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-status-warn" />
              ) : t.node === "policy_rag" ? (
                <FileSearch className="h-3.5 w-3.5 shrink-0 text-lime" />
              ) : t.node === "mcp_tools" ? (
                <Database className="h-3.5 w-3.5 shrink-0 text-lime" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-status-ok" />
              )}
              <span className="truncate text-xs font-medium text-ink-primary">
                {meta.label}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="font-mono text-[11px] text-ink-muted">{t.duration_ms}ms</span>
              {isSelected ? (
                <ChevronDown className="h-3 w-3 text-ink-muted" />
              ) : (
                <ChevronRight className="h-3 w-3 text-ink-muted" />
              )}
            </div>
          </div>

          {isSelected && (
            <div className="mt-2 border-t border-line-subtle pt-2 font-mono text-[11px] leading-relaxed text-ink-secondary">
              {t.detail}
            </div>
          )}
        </button>
      </div>
    );
  }

  function renderWire(isBlockedWire: boolean) {
    return (
      <div className="relative mx-auto h-4 w-[2px] bg-line-subtle">
        {!prefersReduced && (
          <motion.div
            initial={{ y: -4, opacity: 0.2 }}
            animate={{ y: 12, opacity: [0.3, 1, 0.3] }}
            transition={{ repeat: Infinity, duration: 1.2, ease: "linear" }}
            className={`h-2 w-[2px] rounded-full ${
              isBlockedWire ? "bg-status-error" : "bg-lime"
            }`}
          />
        )}
      </div>
    );
  }

  return (
    <aside className="flex h-full w-full flex-col border-l border-line-subtle bg-surface lg:w-80">
      <div className="flex h-11 shrink-0 items-center justify-between border-b border-line-subtle px-4">
        <div className="flex items-center gap-2">
          <Activity className="h-3.5 w-3.5 text-lime" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-primary">
            Agent X-Ray
          </h2>
        </div>

        <div className="flex items-center gap-2">
          {traces.length > 0 && (
            <span
              className={`font-mono text-[11px] ${
                hasBlocked ? "text-status-error" : "text-ink-secondary"
              }`}
            >
              {totalMs}ms
            </span>
          )}
          {isRunning && (
            <span className="inline-flex items-center gap-1 rounded-pill bg-lime-muted px-2 py-0.5 font-mono text-[10px] text-lime">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-lime" />
              LIVE
            </span>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Agent X-Ray"
              className="hidden rounded-sm p-1 text-ink-muted hover:bg-elevated hover:text-ink-primary lg:inline-flex"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {redactions.length > 0 && (
        <div className="mx-3 mt-3 rounded-md border border-status-warn/40 bg-status-warn/10 p-2.5">
          <div className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-status-warn">
            PII Redacted Before LLM
          </div>
          <div className="flex flex-wrap gap-1.5">
            {redactions.map((r, idx) => (
              <span
                key={`${r.tag}-${idx}`}
                className="rounded-sm bg-status-warn/20 px-1.5 py-0.5 font-mono text-[11px] font-medium text-status-warn"
              >
                {r.tag}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-3">
        {traces.length === 0 ? (
          <div className="flex h-48 flex-col items-center justify-center text-center">
            <p className="max-w-[210px] text-xs leading-relaxed text-ink-muted">
              Circuit trace lights up node-by-node when you send a message or speak.
            </p>
          </div>
        ) : (
          <div className="space-y-0">
            {preBranch.map((t, i) => {
              const globalIdx = traces.indexOf(t);
              return (
                <div key={`${t.node}-${i}`}>
                  {renderNode(t, globalIdx)}
                  {(i < preBranch.length - 1 || ragNode || mcpNode || postBranch.length > 0) &&
                    renderWire(t.status === "blocked")}
                </div>
              );
            })}

            {/* Visible RAG / MCP Branch Split */}
            {(ragNode || mcpNode) && (
              <div>
                <div className="grid grid-cols-2 gap-2">
                  <div
                    className={`rounded-md border p-1 ${
                      ragNode ? "border-lime/30 bg-lime/5" : "border-line-subtle opacity-35"
                    }`}
                  >
                    <div className="mb-1 px-1 font-mono text-[9px] uppercase tracking-wider text-ink-muted">
                      RAG Branch
                    </div>
                    {ragNode ? (
                      renderNode(ragNode, traces.indexOf(ragNode), true)
                    ) : (
                      <div className="p-2 font-mono text-[10px] text-ink-muted">Skipped</div>
                    )}
                  </div>

                  <div
                    className={`rounded-md border p-1 ${
                      mcpNode ? "border-lime/30 bg-lime/5" : "border-line-subtle opacity-35"
                    }`}
                  >
                    <div className="mb-1 px-1 font-mono text-[9px] uppercase tracking-wider text-ink-muted">
                      MCP Branch
                    </div>
                    {mcpNode ? (
                      renderNode(mcpNode, traces.indexOf(mcpNode), true)
                    ) : (
                      <div className="p-2 font-mono text-[10px] text-ink-muted">Skipped</div>
                    )}
                  </div>
                </div>
                {postBranch.length > 0 && renderWire(hasBlocked)}
              </div>
            )}

            {postBranch.map((t, i) => {
              const globalIdx = traces.indexOf(t);
              return (
                <div key={`${t.node}-${i}`}>
                  {renderNode(t, globalIdx)}
                  {i < postBranch.length - 1 && renderWire(t.status === "blocked")}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
}
