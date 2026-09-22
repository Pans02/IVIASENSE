// Piezas de formulario reutilizables, con el estilo "Graphite".

import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
} from "react";
import { LoaderCircle, TriangleAlert } from "lucide-react";

export function Campo({
  etiqueta,
  ...props
}: { etiqueta: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="campo-label">
      <span>{etiqueta}</span>
      <input {...props} className="campo" />
    </label>
  );
}

export function Selector({
  etiqueta,
  children,
  ...props
}: { etiqueta: string } & SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <label className="campo-label">
      <span>{etiqueta}</span>
      <select {...props} className="campo">
        {children}
      </select>
    </label>
  );
}

export function Boton({
  children,
  cargando = false,
  textoCargando,
  variante = "primario",
  className = "",
  ...props
}: {
  children: ReactNode;
  cargando?: boolean;
  /** Texto a mostrar mientras carga (por defecto, deja el mismo texto del boton). */
  textoCargando?: string;
  variante?: "primario" | "secundario" | "fantasma";
  className?: string;
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      disabled={props.disabled || cargando}
      aria-busy={cargando}
      className={`boton boton-${variante} ${className}`}
    >
      {cargando && (
        <LoaderCircle className="size-4 animate-spin" strokeWidth={2} aria-hidden="true" />
      )}
      {cargando ? (textoCargando ?? children) : children}
    </button>
  );
}

export function Aviso({ texto }: { texto: string | null }) {
  if (!texto) return null;
  return (
    <p className="aviso" role="alert">
      <TriangleAlert className="size-4 shrink-0 text-[var(--negativo)]" strokeWidth={1.75} />
      <span>{texto}</span>
    </p>
  );
}
