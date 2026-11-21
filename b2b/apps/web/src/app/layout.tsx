import type { Metadata, Viewport } from "next";
import { Barlow, Roboto_Condensed } from "next/font/google";
import { Marco } from "@/components/shell/marco";
import { ProveedorPortal } from "@/lib/portal";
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
  title: { default: "Portal mayorista · LCDC Autopartes", template: "%s · LCDC Autopartes" },
  description: "Portal para que las tiendas pidan a La Casa del Colt a cualquier hora.",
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
        <ProveedorPortal>
          <Marco>{children}</Marco>
        </ProveedorPortal>
      </body>
    </html>
  );
}
