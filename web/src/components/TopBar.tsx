import { useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  Command,
  PanelRight,
  Shield,
} from "lucide-react";
import { EmployeeInfo } from "../types";

interface TopBarProps {
  signedInAs: string;
  onIdentityChange: (id: string) => void;
  employees: EmployeeInfo[];
  isStreaming: boolean;
  xrayOpen: boolean;
  onToggleXray: () => void;
  onOpenCommandPalette: () => void;
  mobileTab: "controls" | "chat" | "xray";
  onMobileTabChange: (tab: "controls" | "chat" | "xray") => void;
}

function getInitials(label: string): string {
  if (label === "HR Admin") return "HA";
  return label.slice(0, 3).toUpperCase();
}

export function TopBar({
  signedInAs,
  onIdentityChange,
  employees,
  isStreaming,
  xrayOpen,
  onToggleXray,
  onOpenCommandPalette,
  mobileTab,
  onMobileTabChange,
}: TopBarProps) {
  const [avatarOpen, setAvatarOpen] = useState(false);
  const [archOpen, setArchOpen] = useState(false);
  const avatarRef = useRef<HTMLDivElement>(null);
  const archRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (avatarRef.current && !avatarRef.current.contains(e.target as Node)) {
        setAvatarOpen(false);
      }
      if (archRef.current && !archRef.current.contains(e.target as Node)) {
        setArchOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAvatarOpen(false);
        setArchOpen(false);
      }
    };
    window.addEventListener("mousedown", onClickOutside);
    window.addEventListener("keydown", onEsc);
    return () => {
      window.removeEventListener("mousedown", onClickOutside);
      window.removeEventListener("keydown", onEsc);
    };
  }, []);

  const currentEmp = employees.find((e) => e.employee_id === signedInAs);

  return (
    <header className="flex h-12 shrink-0 items-center justify-between border-b border-line-subtle bg-surface px-3 sm:px-4">
      {/* Left: Brand + Live Status + Architecture Popover */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-sm bg-lime text-canvas">
            <Shield className="h-4 w-4 stroke-[2.25]" />
          </div>
          <span className="text-[15px] font-semibold tracking-tight text-ink-primary">
            WorkPilot
          </span>
        </div>

        <span className="hidden items-center gap-1.5 rounded-pill border border-line-subtle bg-elevated px-2 py-0.5 font-mono text-[11px] text-ink-secondary sm:inline-flex">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              isStreaming ? "animate-pulse bg-lime" : "bg-status-ok"
            }`}
          />
          {isStreaming ? "Running" : "Online"}
        </span>

        <div ref={archRef} className="relative hidden md:block">
          <button
            type="button"
            onClick={() => setArchOpen((v) => !v)}
            className="inline-flex items-center gap-1 rounded-sm border border-line-subtle bg-elevated px-2 py-1 font-mono text-[11px] text-ink-secondary transition hover:border-line-strong hover:text-ink-primary"
          >
            Architecture
            <ChevronDown className="h-3 w-3" />
          </button>

          {archOpen && (
            <div className="absolute left-0 top-9 z-40 w-72 rounded-lg border border-line-strong bg-elevated p-3 shadow-floating">
              <p className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                Pipeline Stack
              </p>
              <ul className="mt-2 space-y-1.5 text-xs text-ink-secondary">
                <li className="flex justify-between">
                  <span>Orchestration</span>
                  <span className="font-mono text-ink-primary">LangGraph</span>
                </li>
                <li className="flex justify-between">
                  <span>Model</span>
                  <span className="font-mono text-ink-primary">Gemini 3.8 Flash</span>
                </li>
                <li className="flex justify-between">
                  <span>Policy RAG</span>
                  <span className="font-mono text-ink-primary">pgvector (768d)</span>
                </li>
                <li className="flex justify-between">
                  <span>Records</span>
                  <span className="font-mono text-ink-primary">MCP Least-Privilege</span>
                </li>
                <li className="flex justify-between">
                  <span>PII &amp; Voice</span>
                  <span className="font-mono text-ink-primary">Presidio • Whisper • Edge</span>
                </li>
              </ul>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Tab Switcher */}
      <div className="flex items-center gap-1 rounded-md border border-line-subtle bg-canvas p-0.5 lg:hidden">
        {(["controls", "chat", "xray"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => onMobileTabChange(tab)}
            className={`rounded-sm px-2 py-1 text-[11px] font-medium capitalize transition ${
              mobileTab === tab
                ? "bg-elevated text-lime"
                : "text-ink-secondary hover:text-ink-primary"
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Right: Cmd+K, Avatar Switcher, X-Ray Toggle */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onOpenCommandPalette}
          aria-label="Open command palette"
          className="hidden items-center gap-1.5 rounded-sm border border-line-subtle bg-elevated px-2 py-1 text-xs text-ink-secondary transition hover:border-line-strong hover:text-ink-primary sm:inline-flex"
        >
          <Command className="h-3 w-3" />
          <span className="font-mono text-[11px]">K</span>
        </button>

        {/* Avatar Identity Dropdown */}
        <div ref={avatarRef} className="relative">
          <button
            type="button"
            onClick={() => setAvatarOpen((v) => !v)}
            aria-label="Switch signed-in identity"
            className="flex items-center gap-2 rounded-pill border border-line-subtle bg-elevated py-1 pl-1 pr-2.5 text-xs transition hover:border-line-strong"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-lime-muted font-mono text-[10px] font-semibold text-lime">
              {getInitials(signedInAs)}
            </span>
            <span className="hidden max-w-[130px] truncate font-medium text-ink-primary sm:inline">
              {currentEmp ? currentEmp.full_name : signedInAs}
            </span>
            <ChevronDown className="h-3.5 w-3.5 text-ink-muted" />
          </button>

          {avatarOpen && (
            <div className="absolute right-0 top-10 z-40 w-64 rounded-lg border border-line-strong bg-elevated p-1.5 shadow-floating">
              <div className="px-2 py-1.5 font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                Signed In As
              </div>
              <button
                type="button"
                onClick={() => {
                  onIdentityChange("HR Admin");
                  setAvatarOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-sm px-2.5 py-2 text-left text-xs transition ${
                  signedInAs === "HR Admin"
                    ? "bg-lime-muted text-lime"
                    : "text-ink-primary hover:bg-white/5"
                }`}
              >
                <span>HR Admin</span>
                <span className="font-mono text-[10px] text-ink-muted">All records</span>
              </button>
              <div className="my-1 border-t border-line-subtle" />
              <div className="max-h-56 overflow-y-auto">
                {employees.map((emp) => (
                  <button
                    key={emp.employee_id}
                    type="button"
                    onClick={() => {
                      onIdentityChange(emp.employee_id);
                      setAvatarOpen(false);
                    }}
                    className={`flex w-full items-center justify-between rounded-sm px-2.5 py-1.5 text-left text-xs transition ${
                      signedInAs === emp.employee_id
                        ? "bg-lime-muted text-lime"
                        : "text-ink-secondary hover:bg-white/5 hover:text-ink-primary"
                    }`}
                  >
                    <span className="truncate">{emp.full_name}</span>
                    <span className="font-mono text-[10px] text-ink-muted">
                      {emp.employee_id}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleXray}
          aria-label={xrayOpen ? "Collapse Agent X-Ray" : "Expand Agent X-Ray"}
          className={`hidden items-center gap-1.5 rounded-sm border px-2.5 py-1 text-xs font-medium transition lg:inline-flex ${
            xrayOpen
              ? "border-lime/40 bg-lime-muted text-lime"
              : "border-line-subtle bg-elevated text-ink-secondary hover:border-line-strong hover:text-ink-primary"
          }`}
        >
          <PanelRight className="h-3.5 w-3.5" />
          <span>X-Ray</span>
        </button>
      </div>
    </header>
  );
}
