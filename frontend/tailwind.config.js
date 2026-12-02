import daisyui from "daisyui";

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: "rgb(var(--c-bg) / <alpha-value>)", // background
        surface: "rgb(var(--c-surface) / <alpha-value>)", // cards, inputs, received bubbles
        sage: "rgb(var(--c-primary) / <alpha-value>)", // primary
        gold: "rgb(var(--c-accent) / <alpha-value>)", // accent
        cream: "rgb(var(--c-text) / <alpha-value>)", // text
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        display: ["Inter", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [daisyui],
  daisyui: {
    logs: false,
    themes: [
      {
        relay: {
          "color-scheme": "light",
          primary: "#343A40",
          "primary-content": "#F5F6F7",
          secondary: "#A9B0B8",
          accent: "#A9B0B8",
          neutral: "#343A40",
          "base-100": "#F5F6F7",
          "base-200": "#FFFFFF",
          "base-300": "#E3E6E9",
          "base-content": "#343A40",
          success: "#3E9B6A",
          error: "#C0443A",
          "--rounded-box": "1.25rem",
          "--rounded-btn": "9999px",
          "--rounded-badge": "0.375rem",
        },
      },
      {
        "relay-dark": {
          "color-scheme": "dark",
          primary: "#A9B0B8",
          "primary-content": "#0D0F11",
          secondary: "#606871",
          accent: "#606871",
          neutral: "#181B1F",
          "base-100": "#0D0F11",
          "base-200": "#181B1F",
          "base-300": "#23272C",
          "base-content": "#F5F6F7",
          success: "#4DB07C",
          error: "#E0685D",
          "--rounded-box": "1.25rem",
          "--rounded-btn": "9999px",
          "--rounded-badge": "0.375rem",
        },
      },
    ],
  },
};
