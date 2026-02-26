import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}"
  ],
  theme: {
    extend: {
      colors: {
        background: "#0A0A0A",
        foreground: "#E5FFF3",
        neon: "#00FF9D",
        amber: "#FFB300",
        electric: "#29A8FF",
        terminal: "#3CFF9E",
        panel: "#101516"
      },
      fontFamily: {
        sans: ["var(--font-space)", "system-ui", "sans-serif"],
        mono: ["var(--font-plex)", "monospace"],
        retro: ["var(--font-vt323)", "monospace"]
      },
      backgroundImage: {
        "grid-fade":
          "radial-gradient(circle at center, rgba(0,255,157,0.16) 0%, rgba(0,0,0,0) 62%), linear-gradient(rgba(0,255,157,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(0,255,157,0.08) 1px, transparent 1px)"
      },
      keyframes: {
        pulseLine: {
          "0%, 100%": { opacity: "0.35" },
          "50%": { opacity: "1" }
        },
        flicker: {
          "0%, 100%": { opacity: "0.96" },
          "50%": { opacity: "1" },
          "52%": { opacity: "0.88" }
        },
        scan: {
          "0%": { transform: "translateY(-100%)" },
          "100%": { transform: "translateY(100%)" }
        }
      },
      animation: {
        pulseLine: "pulseLine 2s ease-in-out infinite",
        flicker: "flicker 4s linear infinite",
        scan: "scan 8s linear infinite"
      }
    }
  },
  plugins: []
};

export default config;
