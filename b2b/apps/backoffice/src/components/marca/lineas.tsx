import { cn } from "@/lib/utils";

const BARRAS = [
  { y: 0, ancho: 38 },
  { y: 7, ancho: 30 },
  { y: 14, ancho: 22 },
];

export function LineasVelocidad({ className, animar = true }: { className?: string; animar?: boolean }) {
  return (
    <svg viewBox="0 0 40 18" className={cn("h-[18px] w-10 shrink-0 text-rojo", className)} aria-hidden="true">
      {BARRAS.map((b, i) => (
        <path
          key={b.y}
          d={`M0 ${b.y + 4}h${b.ancho}l2-4h-${b.ancho}z`}
          fill="currentColor"
          className={animar ? "trazo" : undefined}
          style={animar ? { animationDelay: `${40 + i * 50}ms` } : undefined}
        />
      ))}
    </svg>
  );
}

export function Rayas({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex h-3 w-5 flex-col justify-between", className)} aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="block h-[2px] origin-left -skew-x-[24deg] animate-latido rounded-full bg-current"
          style={{ width: `${100 - i * 22}%`, animationDelay: `${i * 140}ms` }}
        />
      ))}
    </span>
  );
}
