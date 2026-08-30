// Resultado de una importacion: que se detecto en el archivo.

import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, CircleAlert, Sparkles } from "lucide-react";
import type { ImportacionDetalle } from "@iviasense/tipos";
import { Cargando } from "../../componentes/Cargando";
import { Aviso, Boton } from "../../componentes/Formulario";
import { ErrorPeticion, pedir } from "../../utilidades/cliente-api";

function kb(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function ResultadoImportacion() {
  const { idNegocio = "", id = "" } = useParams();
  const [imp, setImp] = useState<ImportacionDetalle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [procesando, setProcesando] = useState(false);

  const cargar = useCallback(async () => {
    setError(null);
    try {
      setImp(
        await pedir<ImportacionDetalle>(
          `/negocios/${idNegocio}/importaciones/${id}`,
        ),
      );
    } catch (err) {
      setError(err instanceof ErrorPeticion ? err.message : "No se pudo cargar");
    }
  }, [idNegocio, id]);

  async function procesar() {
    setError(null);
    setProcesando(true);
    try {
      setImp(
        await pedir<ImportacionDetalle>(
          `/negocios/${idNegocio}/importaciones/${id}/procesar`,
          { method: "POST" },
        ),
      );
    } catch (err) {
      setError(err instanceof ErrorPeticion ? err.message : "No se pudo procesar");
    } finally {
      setProcesando(false);
    }
  }

  useEffect(() => {
    cargar();
  }, [cargar]);

  if (error) {
    return (
      <section className="mx-auto max-w-[46rem]">
        <Aviso texto={error} />
      </section>
    );
  }
  if (!imp) return <Cargando texto="Cargando resultado..." />;

  const ok = imp.estado === "completado";

  return (
    <section className="mx-auto flex max-w-[46rem] flex-col gap-5">
      <div>
        <Link
          to="/panel"
          className="inline-flex items-center gap-1.5 text-[0.8rem] font-medium text-[var(--texto-debil)] transition-colors hover:text-[var(--texto)]"
        >
          <ArrowLeft className="size-3.5" strokeWidth={2} />
          Resumen
        </Link>
        <h1 className="titulo-pagina mt-3">Resultado de la importacion</h1>
      </div>

      <div
        className={`tarjeta flex items-start gap-3 p-4 ${
          ok
            ? ""
            : "border-[color-mix(in_srgb,var(--negativo)_35%,var(--borde))]"
        }`}
      >
        {ok ? (
          <CheckCircle2
            className="mt-0.5 size-5 shrink-0 text-[var(--positivo)]"
            strokeWidth={1.75}
          />
        ) : (
          <CircleAlert
            className="mt-0.5 size-5 shrink-0 text-[var(--negativo)]"
            strokeWidth={1.75}
          />
        )}
        <div>
          <p className="font-semibold">
            {imp.procesado
              ? "Datos cargados al panel"
              : ok
                ? "Archivo leido correctamente"
                : "No se pudo leer el archivo"}
          </p>
          {imp.observaciones && (
            <p className="mt-0.5 text-[0.88rem] text-[var(--texto-tenue)]">
              {imp.observaciones}
            </p>
          )}
        </div>
      </div>

      {ok && !imp.procesado && (
        <div className="tarjeta flex flex-wrap items-center justify-between gap-3 p-4">
          <p className="text-[0.9rem] text-[var(--texto-tenue)]">
            El siguiente paso limpia los datos y los carga al panel y al
            asistente.
          </p>
          <Boton type="button" onClick={procesar} cargando={procesando}>
            <Sparkles className="size-4" strokeWidth={2} />
            Procesar y cargar
          </Boton>
        </div>
      )}

      {imp.procesado && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="tarjeta p-4">
            <div className="text-[0.72rem] font-medium uppercase tracking-wide text-[var(--texto-debil)]">
              Cargadas al panel
            </div>
            <div className="mt-1 font-mono text-[0.95rem] text-[var(--positivo)]">
              {imp.registrosValidos.toLocaleString("es-ES")}
            </div>
          </div>
          <div className="tarjeta p-4">
            <div className="text-[0.72rem] font-medium uppercase tracking-wide text-[var(--texto-debil)]">
              Filas descartadas
            </div>
            <div className="mt-1 font-mono text-[0.95rem]">
              {imp.registrosError.toLocaleString("es-ES")}
            </div>
          </div>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { l: "Archivo", v: imp.archivo },
          { l: "Tamano", v: kb(imp.tamano) },
          { l: "Filas de datos", v: imp.registrosTotales.toLocaleString("es-ES") },
        ].map((d) => (
          <div key={d.l} className="tarjeta p-4">
            <div className="text-[0.72rem] font-medium uppercase tracking-wide text-[var(--texto-debil)]">
              {d.l}
            </div>
            <div className="mt-1 truncate font-mono text-[0.95rem]">{d.v}</div>
          </div>
        ))}
      </div>

      {imp.columnas.length > 0 && (
        <div>
          <p className="mb-2 text-sm font-semibold">
            Columnas detectadas ({imp.columnas.length})
          </p>
          <div className="flex flex-wrap gap-1.5">
            {imp.columnas.map((c) => (
              <span key={c} className="chip">
                {c}
              </span>
            ))}
          </div>
        </div>
      )}

      {imp.muestra.length > 0 && (
        <div>
          <p className="mb-2 text-sm font-semibold">
            Vista previa (primeras {imp.muestra.length} filas)
          </p>
          <div className="overflow-x-auto rounded-xl border border-[var(--borde)]">
            <table className="w-full text-[0.82rem]">
              <thead className="bg-[var(--superficie-2)] text-left">
                <tr>
                  {imp.columnas.map((c) => (
                    <th key={c} className="whitespace-nowrap px-3 py-2 font-semibold">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {imp.muestra.map((fila, i) => (
                  <tr key={i} className="border-t border-[var(--borde)]">
                    {imp.columnas.map((_, j) => (
                      <td key={j} className="whitespace-nowrap px-3 py-1.5">
                        {fila[j] ?? ""}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="flex gap-2">
        <Link to="/importar" className="boton boton-secundario">
          Subir otro archivo
        </Link>
        <Link to="/panel" className="boton boton-fantasma">
          Volver al resumen
        </Link>
      </div>
    </section>
  );
}
