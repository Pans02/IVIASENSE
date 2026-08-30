// Subir un archivo de ventas (Excel o CSV) para un negocio.

import { useRef, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { FileUp, Loader2, UploadCloud } from "lucide-react";
import type { ImportacionDetalle } from "@iviasense/tipos";
import { useSesion } from "../../contexto/SesionContexto";
import { Aviso } from "../../componentes/Formulario";
import { ErrorPeticion, pedir } from "../../utilidades/cliente-api";

const EXTS = [".csv", ".xlsx", ".xls"];

function valido(nombre: string): boolean {
  return EXTS.some((e) => nombre.toLowerCase().endsWith(e));
}

export function Importar() {
  const { negocioActivo } = useSesion();
  const navegar = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);

  const [sobre, setSobre] = useState(false);
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!negocioActivo) return <Navigate to="/negocios" replace />;

  async function subir(archivo: File) {
    setError(null);
    if (!valido(archivo.name)) {
      setError("Solo se admiten archivos .csv, .xlsx o .xls.");
      return;
    }
    setSubiendo(true);
    try {
      const fd = new FormData();
      fd.append("archivo", archivo);
      const detalle = await pedir<ImportacionDetalle>(
        `/negocios/${negocioActivo!.id}/importaciones`,
        { method: "POST", body: fd },
      );
      navegar(
        `/negocios/${negocioActivo!.id}/importaciones/${detalle.id}`,
        { replace: true },
      );
    } catch (err) {
      setError(
        err instanceof ErrorPeticion ? err.message : "No se pudo subir el archivo",
      );
    } finally {
      setSubiendo(false);
    }
  }

  return (
    <section className="mx-auto flex max-w-[38rem] flex-col gap-5">
      <div>
        <h1 className="titulo-pagina">Subir datos de {negocioActivo.nombre}</h1>
        <p className="sub-pagina">
          Un archivo de ventas en Excel (.xlsx, .xls) o CSV. Detectamos las
          columnas automaticamente.
        </p>
      </div>

      <label
        onDragOver={(e) => {
          e.preventDefault();
          setSobre(true);
        }}
        onDragLeave={() => setSobre(false)}
        onDrop={(e) => {
          e.preventDefault();
          setSobre(false);
          const f = e.dataTransfer.files?.[0];
          if (f) subir(f);
        }}
        className={`flex cursor-pointer flex-col items-center gap-3 rounded-xl border-2 border-dashed px-6 py-14 text-center transition-colors ${
          sobre
            ? "border-[var(--acento)] bg-[var(--acento-suave)]"
            : "border-[var(--borde-fuerte)] bg-[var(--superficie)] hover:border-[var(--acento)]"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept={EXTS.join(",")}
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) subir(f);
            e.target.value = "";
          }}
          disabled={subiendo}
        />
        {subiendo ? (
          <>
            <Loader2
              className="size-7 animate-spin text-[var(--acento)]"
              strokeWidth={1.75}
            />
            <span className="text-sm text-[var(--texto-tenue)]">
              Procesando el archivo...
            </span>
          </>
        ) : (
          <>
            <span className="insignia">
              <UploadCloud className="size-6" strokeWidth={1.75} />
            </span>
            <span className="font-semibold">
              Arrastra tu archivo aqui o haz clic
            </span>
            <span className="text-[0.82rem] text-[var(--texto-debil)]">
              .csv, .xlsx o .xls · hasta 10 MB
            </span>
          </>
        )}
      </label>

      <Aviso texto={error} />

      <div className="tarjeta flex items-start gap-3 p-4 text-[0.85rem] text-[var(--texto-tenue)]">
        <FileUp
          className="mt-0.5 size-4 shrink-0 text-[var(--acento)]"
          strokeWidth={1.75}
        />
        <p>
          En este paso solo se guarda y se leen las columnas. La limpieza de los
          datos y el calculo de indicadores llegan en la Semana 6.
        </p>
      </div>
    </section>
  );
}
