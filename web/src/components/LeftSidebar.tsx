import { BookOpen, ChevronLeft, ChevronRight, FileText } from "lucide-react";
import { PolicyDoc } from "../types";

interface LeftSidebarProps {
  policies: PolicyDoc[];
  collapsed: boolean;
  onToggleCollapse: () => void;
  onSelectPolicy: (doc: PolicyDoc) => void;
}

export function LeftSidebar({
  policies,
  collapsed,
  onToggleCollapse,
  onSelectPolicy,
}: LeftSidebarProps) {
  return (
    <aside
      className={`flex h-full shrink-0 flex-col border-r border-line-subtle bg-surface transition-all duration-200 ${
        collapsed ? "w-full lg:w-14" : "w-full lg:w-64"
      }`}
    >
      <div className="flex h-11 items-center justify-between border-b border-line-subtle px-3">
        {!collapsed && (
          <div className="flex items-center gap-2 text-xs font-medium text-ink-secondary">
            <BookOpen className="h-3.5 w-3.5 text-lime" />
            <span>Policies ({policies.length})</span>
          </div>
        )}
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? "Expand policy sidebar" : "Collapse policy sidebar"}
          className="ml-auto hidden h-7 w-7 items-center justify-center rounded-sm text-ink-muted transition hover:bg-elevated hover:text-ink-primary lg:flex"
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <ChevronLeft className="h-4 w-4" />
          )}
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto p-2" aria-label="Policy documents">
        {policies.map((doc) => (
          <button
            key={doc.document}
            type="button"
            title={doc.document}
            onClick={() => onSelectPolicy(doc)}
            className={`group flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-[13px] text-ink-secondary transition hover:bg-elevated hover:text-ink-primary ${
              collapsed ? "justify-center px-0" : ""
            }`}
          >
            <FileText className="h-4 w-4 shrink-0 text-ink-muted transition group-hover:text-lime" />
            {!collapsed && (
              <>
                <span className="flex-1 truncate">{doc.document}</span>
                <span className="font-mono text-[10px] text-ink-muted">
                  {doc.sections.length}
                </span>
              </>
            )}
          </button>
        ))}
      </nav>
    </aside>
  );
}
