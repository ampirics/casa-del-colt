import type { ReactNode } from "react";
import { Logotipo } from "@/components/marca/logotipo";

const LINEAS = [0, 1, 2, 3, 4, 5, 6];

/** Lado negro de las pantallas de entrada y registro. */
export function PanelMarca({ children }: { children?: ReactNode }) {
  return (
    <div className="relative flex flex-col justify-between overflow-hidden bg-menu px-4 py-8 text-white sm:px-6 lg:min-h-dvh lg:px-12 lg:py-12">
      <svg viewBox="0 0 400 180" className="pointer-events-none absolute right-0 top-10 hidden w-[60%] max-w-xl lg:block" aria-hidden="true">
        {LINEAS.map((i) => (
          <path key={i} d={`M${i * 28} ${i * 26}h${400 - i * 28}l-4 8h-${400 - i * 28}z`} fill="#ED1821" className="trazo" style={{ animationDelay: `${i * 50}ms` }} />
        ))}
      </svg>
      <Logotipo className="relative" />
      <div className="relative mt-8 lg:mt-0">{children}</div>
    </div>
  );
}
