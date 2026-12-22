import { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";
import { OrbState } from "../types";

interface VoiceOrbProps {
  state: OrbState;
  audioLevel: number; // 0..1
  compact?: boolean;
  onClick?: () => void;
}

const STATE_LABELS: Record<OrbState, string> = {
  idle: "Ready — Click or hold Space to talk",
  listening: "Listening — Click or release Space to send",
  thinking: "Thinking — Running agent pipeline",
  speaking: "Speaking — Click to stop",
};

export function VoiceOrb({ state, audioLevel, compact = false, onClick }: VoiceOrbProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const prefersReduced = useReducedMotion();
  const stateRef = useRef(state);
  const levelRef = useRef(audioLevel);

  stateRef.current = state;
  levelRef.current = audioLevel;

  const size = compact ? 36 : 128;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.scale(dpr, dpr);

    let rafId = 0;
    let phase = 0;

    const draw = () => {
      const s = stateRef.current;
      const lvl = Math.min(1, Math.max(0, levelRef.current));
      phase += prefersReduced
        ? 0
        : s === "thinking"
          ? 0.08
          : s === "listening" || s === "speaking"
            ? 0.055
            : 0.02;

      ctx.clearRect(0, 0, size, size);
      const cx = size / 2;
      const cy = size / 2;
      const baseR = size * 0.34;
      const amp = prefersReduced
        ? 0
        : s === "listening"
          ? 2 + lvl * (compact ? 3 : 10)
          : s === "speaking"
            ? 2 + lvl * (compact ? 2.5 : 8)
            : s === "thinking"
              ? compact ? 1.5 : 4
              : compact ? 0.5 : 1.5;

      // Outer subtle glow
      const glow = ctx.createRadialGradient(cx, cy, baseR * 0.2, cx, cy, size * 0.48);
      if (s === "listening") {
        glow.addColorStop(0, "rgba(198, 244, 50, 0.35)");
        glow.addColorStop(1, "rgba(198, 244, 50, 0)");
      } else if (s === "speaking") {
        glow.addColorStop(0, "rgba(34, 197, 94, 0.35)");
        glow.addColorStop(1, "rgba(34, 197, 94, 0)");
      } else if (s === "thinking") {
        glow.addColorStop(0, "rgba(245, 158, 11, 0.30)");
        glow.addColorStop(1, "rgba(198, 244, 50, 0)");
      } else {
        glow.addColorStop(0, "rgba(198, 244, 50, 0.16)");
        glow.addColorStop(1, "rgba(198, 244, 50, 0)");
      }
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, size * 0.48, 0, Math.PI * 2);
      ctx.fill();

      // Organic fluid blob path
      const points = 48;
      ctx.beginPath();
      for (let i = 0; i <= points; i++) {
        const angle = (i / points) * Math.PI * 2;
        const wave =
          Math.sin(angle * 3 + phase) * amp * 0.6 +
          Math.cos(angle * 5 - phase * 1.3) * amp * 0.4;
        const r = baseR + wave;
        const x = cx + Math.cos(angle) * r;
        const y = cy + Math.sin(angle) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();

      const grad = ctx.createRadialGradient(
        cx - baseR * 0.25,
        cy - baseR * 0.25,
        baseR * 0.1,
        cx,
        cy,
        baseR + amp
      );
      if (s === "speaking") {
        grad.addColorStop(0, "#E4FF85");
        grad.addColorStop(0.55, "#22C55E");
        grad.addColorStop(1, "#0B2918");
      } else if (s === "thinking") {
        grad.addColorStop(0, "#FDE68A");
        grad.addColorStop(0.55, "#F59E0B");
        grad.addColorStop(1, "#1F1707");
      } else if (s === "listening") {
        grad.addColorStop(0, "#EEFFAD");
        grad.addColorStop(0.55, "#C6F432");
        grad.addColorStop(1, "#192106");
      } else {
        grad.addColorStop(0, "#D9F976");
        grad.addColorStop(0.6, "#88AA22");
        grad.addColorStop(1, "#17171A");
      }

      ctx.fillStyle = grad;
      ctx.fill();

      ctx.strokeStyle =
        s === "speaking"
          ? "rgba(34,197,94,0.65)"
          : s === "thinking"
            ? "rgba(245,158,11,0.6)"
            : "rgba(198,244,50,0.6)";
      ctx.lineWidth = compact ? 1 : 1.5;
      ctx.stroke();

      if (!prefersReduced) {
        rafId = requestAnimationFrame(draw);
      }
    };

    draw();
    return () => cancelAnimationFrame(rafId);
  }, [size, compact, prefersReduced]);

  if (compact) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={STATE_LABELS[state]}
        title={STATE_LABELS[state]}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition hover:bg-white/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-lime"
      >
        <canvas ref={canvasRef} style={{ width: size, height: size }} />
      </button>
    );
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <button
        type="button"
        onClick={onClick}
        aria-label={STATE_LABELS[state]}
        className="group relative flex items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-lime"
      >
        <canvas ref={canvasRef} style={{ width: size, height: size }} />
      </button>
      <span className="font-mono text-[11px] text-ink-muted">{STATE_LABELS[state]}</span>
    </div>
  );
}
