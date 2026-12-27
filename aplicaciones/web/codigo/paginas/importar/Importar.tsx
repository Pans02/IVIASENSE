// Subir un archivo de ventas (Excel o CSV) para un negocio.

import { useRef, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { FileUp, Loader2, UploadCloud } from "lucide-react";
import type { ImportacionDetalle } from "@iviasense/tipos";
import { useSesion } from "../../contexto/SesionContexto";
import { useT } from "../../i18n/contexto";
import { Aviso } from "../../componentes/Formulario";
import { ErrorPeticion, pedir } from "../../utilidades/cliente-api";

const EXTS = [".csv", ".xlsx", ".xls"];
// Tipos MIME de hojas de calculo: el selector del sistema muestra solo estos.
const TIPOS = [
  "text/csv",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
];
/** Tope de tamano (igual al del servidor: limite de Vercel). */
const MAXIMO_BYTES = 4 * 1024 * 1024;

function valido(nombre: string): boolean {
  return EXTS.some((e) => nombre.toLowerCase().endsWith(e));
}

export function Importar() {
  const { negocioActivo } = useSesion();
  const navegar = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const t = useT();

  const [sobre, setSobre] = useState(false);
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!negocioActivo) return <Navigate to="/negocios" replace />;

  async function subir(archivo: File) {
    setError(null);
    if (!valido(archivo.name)) {
      setError(t.importar.soloFormatos);
      return;
    }
    if (archivo.size > MAXIMO_BYTES) {
      setError(t.importar.archivoGrande);
      return;
    }
    if (archivo.size === 0) {
      setError(t.importar.archivoVacio);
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
        err instanceof ErrorPeticion ? err.message : t.importar.noSePudoSubir,
      );
    } finally {
      setSubiendo(false);
    }
  }

  return (
    <section className="mx-auto flex max-w-[38rem] flex-col gap-5">
      <div>
        <h1 className="titulo-pagina">{t.importar.subirDatosTitulo(negocioActivo.nombre)}</h1>
        <p className="sub-pagina">{t.importar.subtitulo}</p>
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
          accept={[...EXTS, ...TIPOS].join(",")}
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
              {t.importar.procesandoArchivo}
            </span>
          </>
        ) : (
          <>
            <span className="insignia">
              <UploadCloud className="size-6" strokeWidth={1.75} />
            </span>
            <span className="font-semibold">
              {t.importar.arrastraOHazClic}
            </span>
            <span className="text-[0.82rem] text-[var(--texto-debil)]">
              {t.importar.formatosAceptados}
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
        <p>{t.importar.notaEtl}</p>
      </div>
    </section>
  );
}
