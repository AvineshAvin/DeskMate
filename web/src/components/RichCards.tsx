import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { CalendarDays, Ticket } from "lucide-react";
import { ChatCard } from "../types";

function CountingNumber({ target }: { target: number }) {
  const prefersReduced = useReducedMotion();
  const [val, setVal] = useState(prefersReduced ? target : 0);

  useEffect(() => {
    if (prefersReduced) {
      setVal(target);
      return;
    }
    let frame = 0;
    const totalFrames = 24;
    const id = requestAnimationFrame(function step() {
      frame += 1;
      const progress = Math.min(1, frame / totalFrames);
      const eased = 1 - Math.pow(1 - progress, 3);
      setVal(Math.round(target * eased));
      if (frame < totalFrames) requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(id);
  }, [target, prefersReduced]);

  return <span>{val}</span>;
}

export function RichCards({ cards }: { cards: ChatCard[] }) {
  const prefersReduced = useReducedMotion();
  if (!cards.length) return null;

  return (
    <div className="mt-4 grid gap-3 sm:grid-cols-2">
      {cards.map((card, idx) => {
        if (card.type === "leave_balance") {
          const d = card.data;
          const ratio = d.annual_total > 0 ? d.annual_remaining / d.annual_total : 0;
          const circumference = 2 * Math.PI * 26;
          const dashOffset = circumference * (1 - ratio);

          return (
            <div
              key={`lb-${idx}`}
              className="flex items-center gap-4 rounded-lg border border-line-subtle bg-surface p-4"
            >
              <div className="relative h-16 w-16 shrink-0">
                <svg className="h-16 w-16 -rotate-90" viewBox="0 0 64 64">
                  <circle
                    cx="32"
                    cy="32"
                    r="26"
                    stroke="rgba(255,255,255,0.08)"
                    strokeWidth="5"
                    fill="none"
                  />
                  <motion.circle
                    cx="32"
                    cy="32"
                    r="26"
                    stroke="#C6F432"
                    strokeWidth="5"
                    strokeLinecap="round"
                    fill="none"
                    strokeDasharray={circumference}
                    initial={{ strokeDashoffset: prefersReduced ? dashOffset : circumference }}
                    animate={{ strokeDashoffset: dashOffset }}
                    transition={{ duration: prefersReduced ? 0 : 0.7, ease: "easeOut" }}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-mono text-base font-semibold text-ink-primary">
                    <CountingNumber target={d.annual_remaining} />
                  </span>
                  <span className="font-mono text-[9px] uppercase tracking-wider text-ink-muted">
                    left
                  </span>
                </div>
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[13px] font-medium text-ink-primary">
                  <CalendarDays className="h-3.5 w-3.5 text-lime" />
                  <span className="truncate">{d.full_name}</span>
                  <span className="font-mono text-[11px] text-ink-muted">{d.employee_id}</span>
                </div>
                <p className="mt-1 font-mono text-[11px] text-ink-secondary">
                  Annual {d.annual_remaining}/{d.annual_total} • Used {d.annual_used}
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-ink-muted">
                  Sick {d.sick_remaining}/{d.sick_total} • WFH {d.wfh_weekly_limit}d/wk
                </p>
              </div>
            </div>
          );
        }

        const t = card.data;
        const isOpen = t.status.toLowerCase() === "open";
        return (
          <div
            key={`tkt-${idx}`}
            className="relative overflow-hidden rounded-lg border border-line-subtle bg-surface"
          >
            {/* Ticket stub perforated top bar */}
            <div className="flex items-center justify-between border-b border-dashed border-line-strong bg-elevated px-4 py-2.5">
              <div className="flex items-center gap-2 font-mono text-xs font-semibold text-ink-primary">
                <Ticket className="h-3.5 w-3.5 text-lime" />
                <span>{t.ticket_id}</span>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-pill px-2 py-0.5 font-mono text-[10px] uppercase ${
                  isOpen
                    ? "bg-status-ok/15 text-status-ok"
                    : "bg-white/10 text-ink-secondary"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isOpen ? "bg-status-ok" : "bg-ink-muted"
                  }`}
                />
                {t.status}
              </span>
            </div>
            <div className="px-4 py-3">
              <p className="text-[13px] leading-snug text-ink-primary">{t.summary}</p>
              <div className="mt-2 flex items-center justify-between font-mono text-[11px] text-ink-muted">
                <span>{t.employee_id}</span>
                <span>{t.category}</span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
