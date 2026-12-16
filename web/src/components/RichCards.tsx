import { motion } from "framer-motion";
import { CalendarDays, Ticket } from "lucide-react";
import { ChatCard } from "../types";

export function RichCards({ cards }: { cards: ChatCard[] }) {
  if (!cards.length) return null;

  return (
    <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
      {cards.map((card, idx) => {
        if (card.type === "leave_balance") {
          const d = card.data;
          const ratio = d.annual_total > 0 ? d.annual_remaining / d.annual_total : 0;
          const circumference = 2 * Math.PI * 26;
          const dashOffset = circumference * (1 - ratio);

          return (
            <div
              key={`lb-${idx}`}
              className="flex items-center gap-3.5 rounded-xl border border-cyan-500/25 bg-slate-900/80 p-3"
            >
              <div className="relative h-16 w-16 shrink-0">
                <svg className="h-16 w-16 -rotate-90" viewBox="0 0 64 64">
                  <circle
                    cx="32"
                    cy="32"
                    r="26"
                    stroke="rgba(148,163,184,0.18)"
                    strokeWidth="6"
                    fill="none"
                  />
                  <motion.circle
                    cx="32"
                    cy="32"
                    r="26"
                    stroke="url(#leaveGrad)"
                    strokeWidth="6"
                    strokeLinecap="round"
                    fill="none"
                    strokeDasharray={circumference}
                    initial={{ strokeDashoffset: circumference }}
                    animate={{ strokeDashoffset: dashOffset }}
                    transition={{ duration: 0.8, ease: "easeOut" }}
                  />
                  <defs>
                    <linearGradient id="leaveGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#8b5cf6" />
                      <stop offset="100%" stopColor="#22d3ee" />
                    </linearGradient>
                  </defs>
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-mono text-sm font-bold text-white">
                    {d.annual_remaining}
                  </span>
                  <span className="text-[9px] text-slate-400">LEFT</span>
                </div>
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-100">
                  <CalendarDays className="h-3.5 w-3.5 text-cyan-400" />
                  <span>
                    {d.full_name} ({d.employee_id})
                  </span>
                </div>
                <p className="mt-1 font-mono text-[11px] text-slate-400">
                  Annual: {d.annual_remaining}/{d.annual_total} days • Used {d.annual_used}
                </p>
                <p className="font-mono text-[11px] text-slate-400">
                  Sick: {d.sick_remaining}/{d.sick_total} • WFH: {d.wfh_weekly_limit}d/wk
                </p>
              </div>
            </div>
          );
        }

        const t = card.data;
        return (
          <div
            key={`tkt-${idx}`}
            className="rounded-xl border border-violet-500/30 bg-slate-900/80 p-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-violet-200">
                <Ticket className="h-3.5 w-3.5 text-violet-400" />
                <span className="font-mono">{t.ticket_id}</span>
              </div>
              <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] uppercase text-emerald-300">
                {t.status}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-slate-300">{t.summary}</p>
            <p className="mt-1 font-mono text-[10px] text-slate-500">
              {t.employee_id} • {t.category}
            </p>
          </div>
        );
      })}
    </div>
  );
}
