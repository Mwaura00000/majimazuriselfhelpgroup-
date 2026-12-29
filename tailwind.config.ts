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
        brand: {
          50: "#eef6f3",
          100: "#d6eae3",
          200: "#afd5c8",
          300: "#7bb8a4",
          400: "#47957e",
          500: "#1f7a62",
          600: "#11614c",
          700: "#0b4d3c",
          800: "#083b2e",
          900: "#062c22",
          950: "#031b15",
        },
        gold: {
          50: "#fbf8ee",
          100: "#f4eccf",
          200: "#e8d69c",
          400: "#d4ab48",
          500: "#c08f26",
          600: "#a0721b",
          700: "#7f5616",
        },
        surface: "#f6f7f5",
      },
      fontFamily: {
        sans: [
          "system-ui",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "Arial",
          "sans-serif",
        ],
      },
      boxShadow: {
        card: "0 1px 2px rgba(6, 44, 34, 0.04), 0 4px 16px -4px rgba(6, 44, 34, 0.05)",
        elevated: "0 8px 30px -8px rgba(6, 44, 34, 0.12)",
      },
    },
  },
  plugins: [],
};

export default config;
