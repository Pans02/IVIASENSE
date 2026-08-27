import { Loader2 } from "lucide-react";

export function Cargando({ texto = "Cargando..." }: { texto?: string }) {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 opacity-70">
      <Loader2 className="size-6 animate-spin text-marca-500" />
      <span className="text-sm">{texto}</span>
    </div>
  );
}
