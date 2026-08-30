import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle2,
  CircleAlert,
  FileSpreadsheet,
  Lightbulb,
  Settings2,
  Sparkles,
  Upload,
} from "lucide-react";
import type { ImportacionResumen } from "@iviasense/tipos";
import { useSesion } from "../../contexto/SesionContexto";
import { pedir } from "../../utilidades/cliente-api";

export function Panel() {
  const { negocioActivo, negocios, elegirNegocio } = useSesion();
  const [importaciones, setImportaciones] = useState<ImportacionResumen[]>([]);

  const cargar = useCallback(async () => {
    if (!negocioActivo) return;
    try {
      setImportaciones(
        await pedir<ImportacionResumen[]>(
          `/negocios/${negocioActivo.id}/importaciones`,
        ),
      );
    } catch {
      setImportaciones([]);
    }
  }, [negocioActivo]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  if (negocios.length === 0) {
    return (
      <div className="tarjeta-guia mx-auto max-w-md p-8 text-center">
        <h1 className="titulo-pagina">Crea tu primer negocio</h1>
        <p className="sub-pagina mx-auto max-w-[34ch]">
          Necesitas un negocio para empezar a cargar datos y ver su resumen.
        </p>
        <Link to="/negocios" className="boton boton-primario mt-5">
          Ir a negocios
        </Link>
      </div>
    );
  }

  if (!negocioActivo) {
    return (
      <section className="flex flex-col gap-4">
        <div>
          <h1 className="titulo-pagina">Elige un negocio</h1>
          <p className="sub-pagina">
            Selecciona cual quieres ver. Podras cambiar desde la barra superior.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {negocios.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => elegirNegocio(n.id)}
              className="tarjeta-accion flex items-center gap-3 p-4 text-left"
            >
              <span className="min-w-0 flex-1 truncate font-semibold">
                {n.nombre}
              </span>
              <ArrowRight
                className="size-4 shrink-0 text-[var(--texto-debil)]"
                strokeWidth={1.75}
              />
            </button>
          ))}
        </div>
      </section>
    );
  }

  const procesadas = importaciones.filter((i) => i.procesado);
  const ventasCargadas = procesadas.reduce(
    (n, i) => n + i.registrosValidos,
    0,
  );
  const conDatos = importaciones.length > 0;
  const ejemplos = [
    "El 70 % de tu ganancia viene de 4 productos.",
    "Las tardes de martes venden un 40 % menos.",
    "Dos promociones se estan vendiendo a perdida.",
  ];

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="titulo-pagina">Resumen de {negocioActivo.nombre}</h1>
        <div className="flex items-center gap-3">
          <Link
            to={`/negocios/${negocioActivo.id}`}
            className="inline-flex items-center gap-1.5 text-[0.83rem] font-medium text-[var(--texto-tenue)] transition-colors hover:text-[var(--texto)]"
          >
            <Settings2 className="size-4" strokeWidth={1.75} />
            Editar negocio
          </Link>
          <Link to="/importar" className="boton boton-primario">
            <Upload className="size-4" strokeWidth={2} />
            Subir datos
          </Link>
        </div>
      </div>

      {ventasCargadas > 0 && (
        <div className="tarjeta flex items-center gap-3 border-[color-mix(in_srgb,var(--positivo)_30%,var(--borde))] p-4">
          <CheckCircle2
            className="size-5 shrink-0 text-[var(--positivo)]"
            strokeWidth={1.75}
          />
          <p className="text-[0.9rem]">
            <b>{ventasCargadas.toLocaleString("es-ES")} ventas</b> cargadas al
            modelo de datos. El panel de indicadores y los graficos llegan en la
            Semana 8.
          </p>
        </div>
      )}

      {!conDatos && (
        <div className="tarjeta flex flex-col items-center gap-4 px-6 py-12 text-center">
          <span className="insignia">
            <FileSpreadsheet className="size-5" strokeWidth={1.75} />
          </span>
          <div>
            <h2 className="text-[1.15rem] font-semibold">Todavia no hay datos</h2>
            <p className="mx-auto mt-1.5 max-w-[46ch] text-[0.92rem] text-[var(--texto-tenue)]">
              Sube un archivo de ventas en Excel o CSV. Detectamos las columnas y,
              en la Semana 6, calcularemos tus ingresos, tu margen y tus productos.
            </p>
          </div>
          <Link to="/importar" className="boton boton-primario">
            <Upload className="size-4" strokeWidth={2} />
            Subir datos
          </Link>
        </div>
      )}

      {importaciones.length > 0 && (
        <div>
          <p className="mb-2 text-sm font-semibold">Archivos subidos</p>
          <div className="overflow-hidden rounded-xl border border-[var(--borde)]">
            {importaciones.map((i, idx) => (
              <Link
                key={i.id}
                to={`/negocios/${negocioActivo.id}/importaciones/${i.id}`}
                className={`flex items-center gap-3 px-4 py-3 text-sm transition-colors hover:bg-[var(--superficie-2)] ${
                  idx > 0 ? "border-t border-[var(--borde)]" : ""
                }`}
              >
                {i.estado === "completado" ? (
                  <CheckCircle2
                    className="size-4 shrink-0 text-[var(--positivo)]"
                    strokeWidth={1.75}
                  />
                ) : i.estado === "error" ? (
                  <CircleAlert
                    className="size-4 shrink-0 text-[var(--negativo)]"
                    strokeWidth={1.75}
                  />
                ) : (
                  <span className="size-4" />
                )}
                <span className="min-w-0 flex-1 truncate font-medium">
                  {i.archivo}
                </span>
                <span className="shrink-0 text-[0.8rem] text-[var(--texto-debil)]">
                  {i.registrosTotales.toLocaleString("es-ES")} filas
                </span>
                <ArrowRight
                  className="size-4 shrink-0 text-[var(--texto-debil)]"
                  strokeWidth={1.75}
                />
              </Link>
            ))}
          </div>
        </div>
      )}

      <div>
        <div className="mb-3 flex items-center gap-2">
          <Lightbulb className="size-4 text-[var(--acento)]" strokeWidth={1.75} />
          <span className="text-sm font-semibold">
            Ejemplos de hallazgos que veras aqui
          </span>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {ejemplos.map((t) => (
            <div
              key={t}
              className="tarjeta flex flex-col gap-2 p-4 text-[0.9rem] text-[var(--texto-tenue)]"
            >
              <Sparkles
                className="size-4 text-[var(--texto-debil)]"
                strokeWidth={1.75}
              />
              {t}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
