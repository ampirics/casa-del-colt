import { cn } from "@/lib/utils";

export function Logotipo({ className, compacto = false }: { className?: string; compacto?: boolean }) {
  return (
    <div className={cn("select-none leading-none", className)} aria-label="LCDC Autopartes, por La Casa del Colt" role="img">
      <div className="flex items-center gap-1">
        <svg viewBox="0 0 14 16" className="h-4 w-3.5 text-rojo" aria-hidden="true">
          <path d="M1 3h9l-1 2H0zM3 7.5h9l-1 2H2zM1 12h9l-1 2H0z" fill="currentColor" />
        </svg>
        <span className="titular text-[32px] leading-none tracking-[-0.04em] text-white">LCDC</span>
      </div>
      {!compacto && (
        <>
          <div className="mt-1.5 pl-[18px] text-2xs font-extrabold italic leading-none tracking-[0.2em] text-rojo">AUTOPARTES</div>
          <div className="mt-1.5 pl-[18px] text-2xs font-medium italic leading-none text-white/75">por La Casa del Colt</div>
        </>
      )}
    </div>
  );
}
