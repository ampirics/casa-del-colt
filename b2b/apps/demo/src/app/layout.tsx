import type { Metadata, Viewport } from "next";
import { Barlow, Roboto_Condensed } from "next/font/google";
import { Marco } from "@/components/shell/marco";
import "./globals.css";

const barlow = Barlow({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800", "900"],
  style: ["normal", "italic"],
  variable: "--fuente-barlow",
  display: "swap",
});

const cifras = Roboto_Condensed({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--fuente-cifras",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Demo · LCDC Autopartes", template: "%s · Demo LCDC" },
  description: "Consola de la demo y WhatsApp simulado de LCDC Autopartes B2B.",
};

export const viewport: Viewport = {
  themeColor: "#000000",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-DO" className={`${barlow.variable} ${cifras.variable}`}>
      <body>
        <Marco>{children}</Marco>
      </body>
    </html>
  );
}
