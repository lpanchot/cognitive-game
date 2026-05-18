import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: {
          50: "#f7f7f8",
          100: "#eeeef1",
          200: "#d9d9e0",
          300: "#b4b4c0",
          400: "#8a8a9b",
          500: "#646475",
          600: "#4b4b59",
          700: "#363642",
          800: "#23232c",
          900: "#13131a",
        },
        accent: {
          DEFAULT: "#5b6cff",
          hover: "#4a5bef",
          soft: "#e9ecff",
        },
        success: "#16a34a",
        danger: "#dc2626",
      },
      fontFamily: {
        sans: ["ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(0,0,0,0.04), 0 8px 24px rgba(15, 23, 42, 0.06)",
      },
    },
  },
  plugins: [],
};
export default config;
