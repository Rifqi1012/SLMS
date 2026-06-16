import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        // AgroTactile Design System
        surface: {
          DEFAULT: "#F0F0F0",
          bright: "#F8F8F8",
          dim: "#E8E8E8",
          container: "#EEEEEE",
          card: "#FFFFFF",
        },
        primary: {
          DEFAULT: "#10B981",
          dark: "#006C49",
          light: "#6FFBBE",
          dim: "#4EDEA3",
          container: "#ECFDF5",
        },
        warning: {
          DEFAULT: "#D97706",
          light: "#FEF3C7",
          container: "#FFFBEB",
        },
        danger: {
          DEFAULT: "#E11D48",
          light: "#FFE4E6",
          container: "#FFF1F2",
        },
        "on-surface": "#1A1C1C",
        "on-surface-variant": "#3C4A42",
        outline: "#6C7A71",
        "outline-variant": "#BBCABF",
      },
      fontFamily: {
        jakarta: ['"Plus Jakarta Sans"', "sans-serif"],
        "mono-sensor": ['"Digital-7"', "monospace"],
      },
      borderRadius: {
        card: "20px",
        btn: "14px",
        section: "24px",
      },
      boxShadow: {
        "neu-raised":
          "6px 6px 14px rgba(0,0,0,0.08), -6px -6px 14px rgba(255,255,255,0.90)",
        "neu-raised-lg":
          "10px 10px 20px #E8E8E8, -10px -10px 20px #F8F8F8",
        "neu-pressed":
          "inset 4px 4px 8px rgba(0,0,0,0.08), inset -4px -4px 8px rgba(255,255,255,0.90)",
        "neu-flat":
          "0 1px 3px rgba(0,0,0,0.04), 0 -1px 2px rgba(255,255,255,0.7)",
        "neu-card":
          "6px 6px 16px rgba(0,0,0,0.06), -6px -6px 16px rgba(255,255,255,0.80)",
      },
      animation: {
        "pulse-slow": "pulse 3s ease-in-out infinite",
        "fade-in": "fadeIn 0.4s ease-out",
        "slide-up": "slideUp 0.4s ease-out",
        "status-pulse": "statusPulse 2s ease-in-out infinite",
      },
      keyframes: {
        fadeIn: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        slideUp: {
          "0%": { opacity: "0", transform: "translateY(12px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        statusPulse: {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.5" },
        },
      },
    },
  },
  plugins: [],
};
export default config;
