import { AlertTriangle, CheckCircle2, Cpu, ShieldAlert } from "lucide-react";
import { RedactionTag, TraceEvent } from "../types";

interface AgentXRayProps {
  traces: TraceEvent[];
  redactions: RedactionTag[];
  isRunning: boolean;
}

const NODE_LABELS: Record<string, string> = {
  pii_redaction: "1. PII Redaction",
  injection_guard: "2. Injection Guard",
  scope_guard: "3. Scope Guard",
  router: "4. Intent Router",
  policy_rag: "5a. Policy RAG",
  mcp_tools: "5b. MCP Data Tool",
  grounded_answer: "6. Grounded Answer",
  output_guard: "7. Output Guard",
};

export function AgentXRay({ traces, redactions, isRunning }: AgentXRayProps) {
  return (
    <aside className="glass-panel flex h-full flex-col rounded-2xl p-4">
      <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-3">
        <div className="flex items-center gap-2">
          <Cpu className="h-4 w-4 text-cyan-400" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
            Agent X-Ray
          </h2>
        </div>
        {isRunning && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan-500/15 px-2 py-0.5 font-mono text-[10px] text-cyan-300">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-cyan-400" />
            LIVE
          </span>
        )}
      </div>

      {redactions.length > 0 && (
        <div className="mb-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-2.5">
          <div className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-amber-300">
            PII Redacted Before LLM
          </div>
          <div className="flex flex-wrap gap-1.5">
            {redactions.map((r, idx) => (
              <span
                key={`${r.tag}-${idx}`}
                className="rounded-md bg-amber-400/20 px-1.5 py-0.5 font-mono text-[11px] font-medium text-amber-200"
              >
                {r.tag}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="flex-1 space-y-2.5 overflow-y-auto pr-1">
        {traces.length === 0 ? (
          <div className="flex h-48 flex-col items-center justify-center text-center text-xs text-slate-500">
            <p className="max-w-[200px]">
              Send a message or speak to inspect each LangGraph node and guardrail live.
            </p>
          </div>
        ) : (
          traces.map((t, i) => {
            const isBlocked = t.status === "blocked";
            const isWarning = t.status === "warning";
            return (
              <div
                key={`${t.node}-${i}`}
                className={`rounded-xl border p-2.5 transition-colors ${
                  isBlocked
                    ? "border-rose-500/50 bg-rose-950/35"
                    : isWarning
                      ? "border-amber-500/40 bg-amber-950/25"
                      : "border-white/10 bg-slate-900/50"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {isBlocked ? (
                      <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                    ) : isWarning ? (
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    )}
                    <span className="text-xs font-medium text-slate-200">
                      {NODE_LABELS[t.node] ?? t.node}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-slate-400">{t.duration_ms}ms</span>
                </div>
                <p
                  className={`mt-1 font-mono text-[11px] leading-relaxed ${
                    isBlocked ? "text-rose-200" : "text-slate-400"
                  }`}
                >
                  {t.detail}
                </p>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
