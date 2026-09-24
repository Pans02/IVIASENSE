// Todos los archivos subidos a un negocio, en su propia pagina (Semana 17
// del rediseno) - antes era una lista plegada y angosta dentro del Panel.

import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CircleAlert,
  FileSpreadsheet,
  Upload,
} from "lucide-react";
import type { ImportacionResumen } from "@iviasense/tipos";
import { useSesion } from "../../contexto/SesionContexto";
import { useT } from "../../i18n/contexto";
import { Cargando } from "../../componentes/Cargando";
import { pedir } from "../../utilidades/cliente-api";

export function ArchivosNegocio() {
  const { idNegocio = "" } = useParams();
  const { negocios } = useSesion();
  const t = useT();
  const negocio = negocios.find((n) => n.id === idNegocio);

  const [importaciones, setImportaciones] = useState<ImportacionResumen[] | null>(null);

  const cargar = useCallback(async () => {
    try {
      setImportaciones(
        await pedir<ImportacionResumen[]>(`/negocios/${idNegocio}/importaciones`),
      );
    } catch {
      setImportaciones([]);
    }
  }, [idNegocio]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  if (!importaciones) return <Cargando texto={t.comun.cargando} />;

  return (
    <section className="mx-auto flex max-w-[42rem] flex-col gap-5">
      <div>
        <Link
          to="/panel"
          className="inline-flex items-center gap-1.5 text-[0.8rem] font-medium text-[var(--texto-debil)] transition-colors hover:text-[var(--texto)]"
        >
          <ArrowLeft className="size-3.5" strokeWidth={2} />
          {t.panel.resumenDe(negocio?.nombre ?? "")}
        </Link>
        <h1 className="titulo-pagina mt-3">
          {t.archivosNegocio.titulo(negocio?.nombre ?? "")}
        </h1>
        <p className="sub-pagina">{t.archivosNegocio.subtitulo}</p>
      </div>

      {importaciones.length === 0 ? (
        <div className="tarjeta flex flex-col items-center gap-4 px-6 py-12 text-center">
          <span className="insignia">
            <FileSpreadsheet className="size-5" strokeWidth={1.75} />
          </span>
          <p className="text-[0.92rem] text-[var(--texto-tenue)]">
            {t.archivosNegocio.sinArchivos}
          </p>
          <Link to="/importar" className="boton boton-primario">
            <Upload className="size-4" strokeWidth={2} />
            {t.archivosNegocio.subirPrimero}
          </Link>
        </div>
      ) : (
        <>
          <div className="tarjeta overflow-hidden p-0">
            {importaciones.map((i, idx) => (
              <Link
                key={i.id}
                to={`/negocios/${idNegocio}/importaciones/${i.id}`}
                className={`flex items-center gap-3 px-4 py-3.5 text-sm transition-colors hover:bg-[var(--superficie-2)] ${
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
                  {t.panel.filas(i.registrosTotales)}
                </span>
                <ArrowRight
                  className="size-4 shrink-0 text-[var(--texto-debil)]"
                  strokeWidth={1.75}
                />
              </Link>
            ))}
          </div>
          <Link to="/importar" className="boton boton-fantasma w-fit text-[0.85rem]">
            <Upload className="size-4" strokeWidth={1.75} />
            {t.archivosNegocio.subirOtro}
          </Link>
        </>
      )}
    </section>
  );
}
