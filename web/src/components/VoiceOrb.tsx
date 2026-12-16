import { motion, useReducedMotion } from "framer-motion";
import { OrbState } from "../types";

interface VoiceOrbProps {
  state: OrbState;
  audioLevel: number; // 0..1
  onClick?: () => void;
}

const STATE_LABELS: Record<OrbState, string> = {
  idle: "MISSION CONTROL READY",
  listening: "LISTENING — CLICK OR RELEASE TO SEND",
  thinking: "AGENT GRAPH EXECUTING",
  speaking: "SPEAKING RESPONSE",
};

export function VoiceOrb({ state, audioLevel, onClick }: VoiceOrbProps) {
  const prefersReduced = useReducedMotion();
  const clamped = Math.min(1, Math.max(0, audioLevel));
  const scale = prefersReduced ? 1 : 1 + clamped * (state === "listening" || state === "speaking" ? 0.28 : 0.05);

  const ringColor =
    state === "listening"
      ? "from-cyan-400 via-sky-400 to-violet-500"
      : state === "thinking"
        ? "from-amber-400 via-violet-500 to-cyan-400"
        : state === "speaking"
          ? "from-emerald-400 via-cyan-400 to-violet-500"
          : "from-violet-500/80 via-indigo-500/70 to-cyan-400/80";

  return (
    <div className="flex flex-col items-center gap-2 py-2">
      <button
        type="button"
        onClick={onClick}
        aria-label={`Voice orb: ${STATE_LABELS[state]}`}
        className="group relative flex h-24 w-24 items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
      >
        {/* Outer reactive aura */}
        <motion.div
          animate={{
            scale: prefersReduced ? 1 : scale * 1.18,
            opacity: state === "idle" ? 0.35 : 0.72,
          }}
          transition={{ type: "spring", stiffness: 260, damping: 20 }}
          className={`absolute inset-0 rounded-full bg-gradient-to-tr ${ringColor} blur-xl`}
        />

        {/* Rotating orbital ring */}
        <motion.div
          animate={
            prefersReduced
              ? {}
              : {
                  rotate: state === "thinking" ? 360 : 180,
                  scale,
                }
          }
          transition={
            prefersReduced
              ? {}
              : {
                  rotate: {
                    repeat: Infinity,
                    duration: state === "thinking" ? 2.4 : 10,
                    ease: "linear",
                  },
                  scale: { type: "spring", stiffness: 280, damping: 18 },
                }
          }
          className={`relative h-20 w-20 rounded-full bg-gradient-to-tr ${ringColor} p-[2px] shadow-lg shadow-violet-950/60`}
        >
          <div className="flex h-full w-full items-center justify-center rounded-full bg-[#070b18]/90 backdrop-blur-md">
            <motion.div
              animate={
                prefersReduced
                  ? {}
                  : {
                      scale: state === "idle" ? [1, 1.06, 1] : 0.9 + clamped * 0.35,
                    }
              }
              transition={
                state === "idle" && !prefersReduced
                  ? { repeat: Infinity, duration: 3.2, ease: "easeInOut" }
                  : { duration: 0.1 }
              }
              className={`h-9 w-9 rounded-full bg-gradient-to-br ${ringColor} opacity-90 shadow-inner`}
            />
          </div>
        </motion.div>
      </button>

      <span className="font-mono text-[10px] tracking-[0.2em] text-slate-400">
        {STATE_LABELS[state]}
      </span>
    </div>
  );
}
