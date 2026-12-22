import { useEffect, useState } from "react";
import { BookOpen, Search, Sparkles, UserCheck, X } from "lucide-react";
import { EmployeeInfo, PolicyDoc } from "../types";

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  employees: EmployeeInfo[];
  policies: PolicyDoc[];
  exampleQuestions: string[];
  onSelectIdentity: (id: string) => void;
  onRunExample: (q: string) => void;
  onOpenPolicy: (doc: PolicyDoc) => void;
}

export function CommandPalette({
  open,
  onClose,
  employees,
  policies,
  exampleQuestions,
  onSelectIdentity,
  onRunExample,
  onOpenPolicy,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!open) setQuery("");
  }, [open]);

  if (!open) return null;

  const q = query.trim().toLowerCase();
  const filteredExamples = exampleQuestions.filter((ex) => ex.toLowerCase().includes(q));
  const filteredPolicies = policies.filter((p) => p.document.toLowerCase().includes(q));
  const filteredEmps = [
    { employee_id: "HR Admin", full_name: "HR Admin (Full Access)", role: "Admin", department: "People Ops" },
    ...employees,
  ].filter(
    (e) =>
      e.employee_id.toLowerCase().includes(q) ||
      e.full_name.toLowerCase().includes(q) ||
      e.department.toLowerCase().includes(q)
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      className="modal-blur fixed inset-0 z-50 flex items-start justify-center p-4 pt-20"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-xl border border-line-strong bg-surface shadow-floating"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-line-subtle px-4 py-3">
          <Search className="h-4 w-4 text-ink-muted" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Switch employee, run example, or open policy..."
            className="flex-1 bg-transparent text-sm text-ink-primary placeholder-ink-muted focus:outline-none"
          />
          <button
            type="button"
            aria-label="Close command palette"
            onClick={onClose}
            className="rounded-sm p-1 text-ink-muted hover:bg-elevated hover:text-ink-primary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-96 space-y-3 overflow-y-auto p-3">
          {filteredExamples.length > 0 && (
            <div>
              <div className="mb-1 px-2 font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                Example Prompts
              </div>
              {filteredExamples.map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => {
                    onRunExample(ex);
                    onClose();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-xs text-ink-secondary transition hover:bg-elevated hover:text-ink-primary"
                >
                  <Sparkles className="h-3.5 w-3.5 shrink-0 text-lime" />
                  <span className="truncate">{ex}</span>
                </button>
              ))}
            </div>
          )}

          {filteredEmps.length > 0 && (
            <div>
              <div className="mb-1 px-2 font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                Switch Employee
              </div>
              {filteredEmps.map((emp) => (
                <button
                  key={emp.employee_id}
                  type="button"
                  onClick={() => {
                    onSelectIdentity(emp.employee_id);
                    onClose();
                  }}
                  className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs text-ink-secondary transition hover:bg-elevated hover:text-ink-primary"
                >
                  <span className="flex items-center gap-2">
                    <UserCheck className="h-3.5 w-3.5 text-ink-muted" />
                    {emp.full_name}
                  </span>
                  <span className="font-mono text-[10px] text-ink-muted">{emp.employee_id}</span>
                </button>
              ))}
            </div>
          )}

          {filteredPolicies.length > 0 && (
            <div>
              <div className="mb-1 px-2 font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                Policy Documents
              </div>
              {filteredPolicies.map((p) => (
                <button
                  key={p.document}
                  type="button"
                  onClick={() => {
                    onOpenPolicy(p);
                    onClose();
                  }}
                  className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs text-ink-secondary transition hover:bg-elevated hover:text-ink-primary"
                >
                  <span className="flex items-center gap-2">
                    <BookOpen className="h-3.5 w-3.5 text-ink-muted" />
                    {p.document}
                  </span>
                  <span className="font-mono text-[10px] text-ink-muted">{p.sections.length}s</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
