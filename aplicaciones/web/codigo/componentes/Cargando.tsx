import { LoaderCircle } from "lucide-react";

export function Cargando({ texto = "Cargando" }: { texto?: string }) {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3">
      <LoaderCircle
        className="size-5 animate-spin text-[var(--acento)]"
        strokeWidth={1.75}
      />
      <span className="text-sm text-[var(--texto-tenue)]">{texto}</span>
    </div>
  );
}
