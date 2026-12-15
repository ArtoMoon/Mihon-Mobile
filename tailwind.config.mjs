/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./app/**/*.{js,jsx,ts,tsx}",
    "./components/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-inter)", "Segoe UI", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "var(--font-inter)", "system-ui", "sans-serif"],
      },
      colors: {
        // Tema renkleri (app/themes.js tarafından CSS değişkeniyle ayarlanır)
        "th-accent": "rgb(var(--th-accent) / <alpha-value>)",
        "th-accent-soft": "rgb(var(--th-accent-soft) / <alpha-value>)",
        "th-accent-pale": "rgb(var(--th-accent-pale) / <alpha-value>)",
        "th-fg": "rgb(var(--th-fg) / <alpha-value>)",
        "th-fg2": "rgb(var(--th-fg2) / <alpha-value>)",
        "th-muted": "rgb(var(--th-muted) / <alpha-value>)",
        "th-muted2": "rgb(var(--th-muted2) / <alpha-value>)",
        "th-bg": "rgb(var(--th-bg) / <alpha-value>)",
        "th-surface": "rgb(var(--th-surface) / <alpha-value>)",
        "th-surface2": "rgb(var(--th-surface2) / <alpha-value>)",
        obsidian: "#09090B",
        surface: "#121216",
        elevated: "#1A1A20",
        card: "#16161C",
        flame: "#F06B3C",
        "flame-hover": "#FF8256",
      },
    },
  },
  plugins: [],
};

