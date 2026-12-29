import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: {
          50: "#f5f7fa",
          100: "#e8edf3",
          200: "#d3dce7",
          300: "#b0bfd1",
          400: "#8297b0",
          500: "#607792",
          600: "#4a5e78",
          700: "#3c4c62",
          800: "#334052",
          900: "#1f2937",
          950: "#141b26",
        },
        accent: {
          50: "#eef6ff",
          100: "#dbeafe",
          200: "#bfdbfe",
          500: "#2563eb",
          600: "#1d4ed8",
          700: "#1e40af",
        },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
