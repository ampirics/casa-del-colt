import type { Config } from "tailwindcss";
import animate from "tailwindcss-animate";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    screens: {
      sm: "640px",
      md: "768px",
      lg: "1024px",
      xl: "1280px",
      "2xl": "1440px",
    },
    extend: {
      colors: {
        rojo: {
          DEFAULT: "#ED1821",
          hover: "#D3141C",
          fuerte: "#D3141C",
          oscuro: "#B0101A",
          suave: "#FDE8E9",
          borde: "#F5B8BB",
        },
        tinta: "#111111",
        lienzo: "#F6F6F6",
        linea: { DEFAULT: "#E3E3E3", suave: "#EEEEEE", fuerte: "#CFCFCF" },
        texto: { DEFAULT: "#111111", 2: "#4A4A4A", 3: "#6B6B6B" },
        menu: {
          DEFAULT: "#000000",
          hover: "#121212",
          activo: "#1C1C1C",
          texto: "#C4C4C4",
          tenue: "#8C8C8C",
          linea: "#262626",
        },
        exito: { DEFAULT: "#14733D", suave: "#E3F4E9", punto: "#1F9D55" },
        aviso: { DEFAULT: "#8A5300", suave: "#FDF1D6", punto: "#D08A00" },
        info: { DEFAULT: "#1D4E9E", suave: "#E5EDFA", punto: "#2F6BD1" },
      },
      fontFamily: {
        sans: ["var(--fuente-barlow)", "system-ui", "sans-serif"],
        cifras: ["var(--fuente-cifras)", "var(--fuente-barlow)", "sans-serif"],
      },
      fontSize: {
        "2xs": ["0.75rem", { lineHeight: "1rem" }],
        xs: ["0.8125rem", { lineHeight: "1.125rem" }],
        sm: ["0.875rem", { lineHeight: "1.25rem" }],
        base: ["0.9375rem", { lineHeight: "1.375rem" }],
        lg: ["1.0625rem", { lineHeight: "1.5rem" }],
        xl: ["1.25rem", { lineHeight: "1.625rem" }],
        "2xl": ["1.5rem", { lineHeight: "1.875rem" }],
        "3xl": ["1.875rem", { lineHeight: "2.125rem" }],
        "4xl": ["2.25rem", { lineHeight: "2.5rem" }],
      },
      borderRadius: {
        none: "0",
        sm: "2px",
        DEFAULT: "3px",
        md: "4px",
        lg: "6px",
        full: "9999px",
      },
      boxShadow: {
        tarjeta: "0 1px 2px rgb(0 0 0 / 0.04)",
        flotante: "0 8px 20px -6px rgb(0 0 0 / 0.22), 0 2px 4px rgb(0 0 0 / 0.06)",
        panel: "-24px 0 48px -16px rgb(0 0 0 / 0.30)",
        dialogo: "0 28px 56px -16px rgb(0 0 0 / 0.40)",
        menu: "0 12px 28px -8px rgb(0 0 0 / 0.25), 0 2px 6px rgb(0 0 0 / 0.08)",
      },
      transitionTimingFunction: {
        pista: "cubic-bezier(0.16, 1, 0.3, 1)",
      },
      keyframes: {
        brillo: {
          "0%": { transform: "translateX(-100%)" },
          "100%": { transform: "translateX(100%)" },
        },
        correr: {
          "0%": { transform: "translateX(-60%) skewX(-24deg)", opacity: "0" },
          "30%": { opacity: "1" },
          "100%": { transform: "translateX(60%) skewX(-24deg)", opacity: "0" },
        },
        latido: {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.35" },
        },
      },
      animation: {
        brillo: "brillo 1.4s cubic-bezier(0.4, 0, 0.2, 1) infinite",
        correr: "correr 1.1s cubic-bezier(0.16, 1, 0.3, 1) infinite",
        latido: "latido 1.6s ease-in-out infinite",
      },
    },
  },
  plugins: [animate],
};

export default config;
