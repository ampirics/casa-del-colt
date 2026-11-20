import { BarraConsola } from "@/components/shell/barra-consola";

export default function LayoutConsola({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-lienzo">
      <BarraConsola />
      <main className="mx-auto w-full max-w-[1680px] px-4 pb-16 pt-6 md:px-6 md:pt-8">{children}</main>
    </div>
  );
}
