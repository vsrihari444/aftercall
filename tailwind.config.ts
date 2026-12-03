import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#1c1915",
        paper: "#f3eee4",
        card: "#fffdf8",
        line: "#e4dacb",
        pine: "#1e4d3a",
        pinesoft: "#e6f2eb",
        copper: "#9a4228",
        coppersoft: "#f8ebe4",
        amber: "#8a5a12",
        ambersoft: "#f8efd8",
        moss: "#4d5c3e",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "sans-serif"],
        display: ["var(--font-display)", "Georgia", "serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      boxShadow: {
        desk: "0 1px 0 rgba(28,25,21,0.04), 0 16px 40px rgba(28,25,21,0.06)",
      },
    },
  },
  plugins: [],
};

export default config;
