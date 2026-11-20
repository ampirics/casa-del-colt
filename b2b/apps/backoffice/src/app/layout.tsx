import type { Metadata, Viewport } from "next";
import { Barlow, Roboto_Condensed } from "next/font/google";
import { ProveedorDemo } from "@/datos/demo";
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
  title: { default: "Mayoreo · LCDC Autopartes", template: "%s · Mayoreo LCDC" },
  description: "Backoffice del módulo Mayoreo de La Casa del Colt.",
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
        <ProveedorDemo>
          <Marco>{children}</Marco>
        </ProveedorDemo>
      </body>
    </html>
  );
}
