// Piezas de formulario reutilizables, con el estilo de la marca.

import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
} from "react";

export function Campo({
  etiqueta,
  ...props
}: { etiqueta: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block space-y-1 text-sm">
      <span className="font-medium">{etiqueta}</span>
      <input
        {...props}
        className="w-full rounded-lg border border-[var(--borde)] bg-[var(--fondo)] px-3 py-2 outline-none focus:border-marca-500"
      />
    </label>
  );
}

export function Boton({
  children,
  cargando = false,
  variante = "primario",
  ...props
}: {
  children: ReactNode;
  cargando?: boolean;
  variante?: "primario" | "secundario";
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  const base =
    "inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors disabled:opacity-60";
  const estilo =
    variante === "primario"
      ? "bg-marca-500 text-white hover:bg-marca-600"
      : "border border-[var(--borde)] hover:bg-[var(--fondo)]";
  return (
    <button {...props} disabled={props.disabled || cargando} className={`${base} ${estilo}`}>
      {cargando ? "Un momento..." : children}
    </button>
  );
}

export function Aviso({ texto }: { texto: string | null }) {
  if (!texto) return null;
  return (
    <p className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
      {texto}
    </p>
  );
}
