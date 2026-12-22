/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        canvas: "#0A0A0B",
        surface: "#111113",
        elevated: "#17171A",
        lime: {
          DEFAULT: "#C6F432",
          muted: "rgba(198, 244, 50, 0.14)",
        },
        status: {
          ok: "#22C55E",
          warn: "#F59E0B",
          error: "#EF4444",
        },
        ink: {
          primary: "#F4F4F5",
          secondary: "#A1A1AA",
          muted: "#71717A",
        },
        line: {
          subtle: "rgba(255, 255, 255, 0.08)",
          strong: "rgba(255, 255, 255, 0.16)",
        },
      },
      fontFamily: {
        sans: ["Geist", "Inter", "system-ui", "sans-serif"],
        mono: ["Geist Mono", "JetBrains Mono", "monospace"],
      },
      borderRadius: {
        sm: "6px",
        md: "10px",
        lg: "14px",
        xl: "18px",
        pill: "9999px",
      },
      boxShadow: {
        floating: "0 12px 32px rgba(0, 0, 0, 0.55)",
        limeGlow: "0 0 24px rgba(198, 244, 50, 0.22)",
        errorGlow: "0 0 20px rgba(239, 68, 68, 0.25)",
      },
    },
  },
  plugins: [],
};
