// Resultado de una importacion: que se detecto en el archivo. Esto es un
// paso de soporte (confirmar que el archivo se leyo bien), no el dashboard
// del negocio - por eso los datos tecnicos del archivo van chicos y al final.

import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronLeft as ChevronLeftIcon,
  ChevronRight as ChevronRightIcon,
  CircleAlert,
  ShoppingCart,
  Sparkles,
  TrendingUp,
  Trash2,
} from "lucide-react";
import type { ImportacionDetalle, TipoImportacion } from "@iviasense/tipos";
import { Cargando } from "../../componentes/Cargando";
import { Aviso, Boton, Selector } from "../../componentes/Formulario";
import { useNotificaciones } from "../../componentes/Notificaciones";
import { useSesion } from "../../contexto/SesionContexto";
import { useT } from "../../i18n/contexto";
import { MONEDAS } from "../../utilidades/chile";
import { ErrorPeticion, pedir } from "../../utilidades/cliente-api";

const FILAS_POR_PAGINA = 10;

function kb(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function ResultadoImportacion() {
  const { idNegocio = "", id = "" } = useParams();
  const navegar = useNavigate();
  const { notificar, actualizar } = useNotificaciones();
  const { negocios } = useSesion();
  const t = useT();
  const [imp, setImp] = useState<ImportacionDetalle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [procesando, setProcesando] = useState(false);
  const [confirmarBorrado, setConfirmarBorrado] = useState(false);
  const [eliminando, setEliminando] = useState(false);
  const [paginaVistaPrevia, setPaginaVistaPrevia] = useState(0);

  const negocio = negocios.find((n) => n.id === idNegocio);
  const monedaNegocio = negocio?.moneda ?? "CLP";
  const [monedaArchivo, setMonedaArchivo] = useState(monedaNegocio);
  const [confirmarMoneda, setConfirmarMoneda] = useState(false);
  const monedaDistinta = monedaArchivo !== monedaNegocio;
  // Semana 21: "ventas" por defecto (el caso mas comun) para no agregarle un
  // clic extra al camino normal, pero visible y facil de cambiar - un
  // archivo de gastos cargado como venta infla ingresos y margen con dinero
  // que en realidad salio del negocio (bug real, corregido esta semana).
  const [tipoImportacion, setTipoImportacion] = useState<TipoImportacion>("ventas");

  const cargar = useCallback(async () => {
    setError(null);
    try {
      const detalle = await pedir<ImportacionDetalle>(
        `/negocios/${idNegocio}/importaciones/${id}`,
      );
      setImp(detalle);
      // Preseleccion (Semana 22): solo al cargar por primera vez, y solo si
      // todavia no se proceso - una vez que la persona toca el selector a
      // mano, este efecto ya no vuelve a correr (cargar() no se repite).
      if (!detalle.procesado) setTipoImportacion(detalle.tipoSugerido);
    } catch (err) {
      setError(err instanceof ErrorPeticion ? err.message : t.negocios.noSePudoCargar);
    }
  }, [idNegocio, id, t.negocios.noSePudoCargar]);

  async function procesar() {
    setProcesando(true);
    const idAviso = notificar("carga", t.resultadoImportacion.limpiandoYCargando);
    try {
      const resultado = await pedir<ImportacionDetalle>(
        `/negocios/${idNegocio}/importaciones/${id}/procesar`,
        { method: "POST", body: JSON.stringify({ tipo: tipoImportacion }) },
      );
      setImp(resultado);
      actualizar(
        idAviso,
        "exito",
        t.resultadoImportacion.ventasCargadasA(
          resultado.registrosValidos.toLocaleString("es-ES"),
        ),
      );
    } catch (err) {
      actualizar(
        idAviso,
        "error",
        err instanceof ErrorPeticion ? err.message : t.resultadoImportacion.noSePudoProcesar,
      );
    } finally {
      setProcesando(false);
    }
  }

  async function eliminar() {
    setEliminando(true);
    const idAviso = notificar("carga", t.resultadoImportacion.eliminandoArchivo);
    try {
      await pedir<void>(`/negocios/${idNegocio}/importaciones/${id}`, {
        method: "DELETE",
        body: JSON.stringify({ confirmar: true }),
      });
      actualizar(idAviso, "info", t.resultadoImportacion.archivoEliminado(imp?.archivo ?? ""));
      navegar("/panel", { replace: true });
    } catch (err) {
      setEliminando(false);
      actualizar(
        idAviso,
        "error",
        err instanceof ErrorPeticion ? err.message : t.negocios.noSePudoEliminar,
      );
    }
  }

  useEffect(() => {
    cargar();
  }, [cargar]);

  if (error) {
    return (
      <section className="mx-auto max-w-[42rem]">
        <Aviso texto={error} />
      </section>
    );
  }
  if (!imp) return <Cargando texto={t.comun.cargando} />;

  const ok = imp.estado === "completado";

  return (
    <section className="mx-auto flex w-full max-w-[64rem] flex-col gap-5">
      <div className="mx-auto w-full max-w-[42rem]">
        <Link
          to="/panel"
          className="inline-flex items-center gap-1.5 text-[0.8rem] font-medium text-[var(--texto-debil)] transition-colors hover:text-[var(--texto)]"
        >
          <ArrowLeft className="size-3.5" strokeWidth={2} />
          {t.resultadoImportacion.volverResumen}
        </Link>
        <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h1 className="titulo-pagina">{t.resultadoImportacion.tuArchivo}</h1>
          <span className="truncate text-[0.78rem] text-[var(--texto-debil)]">
            {imp.archivo} · {kb(imp.tamano)} · {t.panel.filas(imp.registrosTotales)}
          </span>
        </div>
      </div>

      {/* estado del archivo */}
      <div
        className={`tarjeta mx-auto flex w-full max-w-[42rem] items-start gap-3 p-4 ${
          ok ? "" : "border-[color-mix(in_srgb,var(--negativo)_35%,var(--borde))]"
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
              ? t.resultadoImportacion.datosListos
              : ok
                ? t.resultadoImportacion.seLeyoBien
                : t.resultadoImportacion.noSePudoLeer}
          </p>
          {imp.observaciones && !imp.procesado && (
            <p className="mt-0.5 text-[0.88rem] text-[var(--texto-tenue)]">
              {imp.observaciones}
            </p>
          )}
        </div>
      </div>

      {ok && !imp.procesado && (
        <div className="tarjeta mx-auto flex w-full max-w-[42rem] flex-col gap-4 p-4">
          {/* Tipo de archivo (Semana 21): la eleccion mas importante de esta
              pantalla, antes que la moneda - un archivo de gastos marcado
              como venta infla ingresos y margen con dinero que salio del
              negocio (bug real, corregido esta semana), asi que va primero
              y con su propia tarjeta, no metido en la misma fila que el
              selector de moneda. */}
          <div role="radiogroup" aria-label={t.resultadoImportacion.tipoPregunta}>
            <p className="mb-2 text-[0.9rem] font-medium">{t.resultadoImportacion.tipoPregunta}</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                role="radio"
                aria-checked={tipoImportacion === "ventas"}
                onClick={() => setTipoImportacion("ventas")}
                className={`flex flex-col items-start gap-1 rounded-lg border p-3 text-left transition-colors ${
                  tipoImportacion === "ventas"
                    ? "border-[var(--acento)] bg-[var(--acento-suave)]"
                    : "border-[var(--borde)] hover:bg-[var(--superficie-2)]"
                }`}
              >
                <span className="flex items-center gap-1.5 font-semibold">
                  <TrendingUp className="size-4 text-[var(--positivo)]" strokeWidth={1.75} aria-hidden="true" />
                  {t.resultadoImportacion.tipoVentas}
                </span>
                <span className="text-[0.78rem] text-[var(--texto-tenue)]">
                  {t.resultadoImportacion.tipoVentasDescripcion}
                </span>
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={tipoImportacion === "gastos"}
                onClick={() => setTipoImportacion("gastos")}
                className={`flex flex-col items-start gap-1 rounded-lg border p-3 text-left transition-colors ${
                  tipoImportacion === "gastos"
                    ? "border-[var(--acento)] bg-[var(--acento-suave)]"
                    : "border-[var(--borde)] hover:bg-[var(--superficie-2)]"
                }`}
              >
                <span className="flex items-center gap-1.5 font-semibold">
                  <ShoppingCart className="size-4 text-[var(--advertencia)]" strokeWidth={1.75} aria-hidden="true" />
                  {t.resultadoImportacion.tipoGastos}
                </span>
                <span className="text-[0.78rem] text-[var(--texto-tenue)]">
                  {t.resultadoImportacion.tipoGastosDescripcion}
                </span>
              </button>
            </div>
            {imp.tipoSugerido === "gastos" && tipoImportacion === "gastos" && (
              <p className="mt-2 text-[0.78rem] text-[var(--texto-debil)]">
                {t.resultadoImportacion.tipoSugeridoAviso}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--borde)] pt-4">
            <p className="text-[0.9rem] text-[var(--texto-tenue)]">
              {t.resultadoImportacion.faltaPaso}
            </p>
            <div className="flex items-end gap-3">
              <Selector
                etiqueta={t.resultadoImportacion.monedaDelArchivo}
                value={monedaArchivo}
                onChange={(e) => {
                  setMonedaArchivo(e.target.value);
                  setConfirmarMoneda(false);
                }}
                className="w-32"
              >
                {MONEDAS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </Selector>
              <Boton
                type="button"
                onClick={procesar}
                cargando={procesando}
                disabled={monedaDistinta && !confirmarMoneda}
              >
                <Sparkles className="size-4" strokeWidth={2} />
                {t.resultadoImportacion.procesarYCargar}
              </Boton>
            </div>
          </div>

          {monedaDistinta && (
            <div className="aviso aviso-advertencia">
              <span>{t.resultadoImportacion.monedaDistinta(monedaNegocio, monedaArchivo)}</span>
            </div>
          )}
          {monedaDistinta && (
            <label className="flex items-center gap-2.5 text-[0.85rem] text-[var(--texto-tenue)]">
              <input
                type="checkbox"
                className="size-4 accent-[var(--advertencia)]"
                checked={confirmarMoneda}
                onChange={(e) => setConfirmarMoneda(e.target.checked)}
              />
              {t.resultadoImportacion.entiendoMonedaDistinta}
            </label>
          )}
        </div>
      )}

      {/* lo importante: en palabras simples, que gano el negocio con esto */}
      {imp.procesado && (
        <div className="tarjeta mx-auto w-full max-w-[42rem] border-[var(--acento)] p-5 shadow-[var(--sombra-2)]">
          <span className="chip mb-2 inline-flex items-center gap-1.5">
            {imp.tipo === "gastos" ? (
              <ShoppingCart className="size-3.5 text-[var(--advertencia)]" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <TrendingUp className="size-3.5 text-[var(--positivo)]" strokeWidth={1.75} aria-hidden="true" />
            )}
            {t.resultadoImportacion.tipoCargadoComo(
              imp.tipo === "gastos" ? t.resultadoImportacion.tipoGastos : t.resultadoImportacion.tipoVentas,
            )}
          </span>
          <p className="text-[1.02rem] leading-relaxed">
            <b className="text-[var(--positivo)]">
              {t.resultadoImportacion.seCargaronVentas(
                imp.registrosValidos.toLocaleString("es-ES"),
              )}
            </b>{" "}
            {t.resultadoImportacion.aTuNegocio}
            {imp.registrosError > 0 && (
              <> {t.resultadoImportacion.noPudimosUsar(imp.registrosError)}</>
            )}
          </p>
          <Link to="/panel" className="boton boton-primario mt-4">
            {t.resultadoImportacion.verResumenNegocio}
            <ArrowRight className="size-4" strokeWidth={2} />
          </Link>
        </div>
      )}

      {/* datos tecnicos del archivo: secundario, plegado - a lo ancho, no
          encajonado en los 42rem del resto (una tabla con muchas columnas
          necesita el espacio, Semana 17 del rediseno) */}
      {(imp.columnas.length > 0 || imp.muestra.length > 0) && (
        <details className="tarjeta group w-full p-4">
          <summary className="flex cursor-pointer list-none items-center justify-between text-[0.85rem] font-medium text-[var(--texto-tenue)]">
            {t.resultadoImportacion.verDatosOriginales}
            <ChevronDown
              className="size-4 shrink-0 transition-transform group-open:rotate-180"
              strokeWidth={2}
            />
          </summary>

          <div className="mt-4 flex flex-col gap-4">
            {imp.columnas.length > 0 && (
              <div>
                <p className="mb-2 text-[0.8rem] text-[var(--texto-debil)]">
                  {t.resultadoImportacion.columnasDetectadas(imp.columnas.length)}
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

            {imp.muestra.length > 0 && (() => {
              const totalPaginas = Math.max(
                1,
                Math.ceil(imp.muestra.length / FILAS_POR_PAGINA),
              );
              const pagina = Math.min(paginaVistaPrevia, totalPaginas - 1);
              const inicio = pagina * FILAS_POR_PAGINA;
              const filasPagina = imp.muestra.slice(inicio, inicio + FILAS_POR_PAGINA);

              return (
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-[0.8rem] text-[var(--texto-debil)]">
                      {t.resultadoImportacion.vistaPrevia(imp.muestra.length)}
                    </p>
                    {totalPaginas > 1 && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={pagina === 0}
                          onClick={() => setPaginaVistaPrevia((p) => Math.max(0, p - 1))}
                          className="flex size-6 items-center justify-center rounded-md text-[var(--texto-tenue)] transition-colors hover:bg-[var(--superficie-2)] disabled:opacity-30"
                        >
                          <ChevronLeftIcon className="size-3.5" strokeWidth={2} />
                        </button>
                        <span className="text-[0.78rem] text-[var(--texto-debil)]">
                          {t.resultadoImportacion.paginaDe(pagina + 1, totalPaginas)}
                        </span>
                        <button
                          type="button"
                          disabled={pagina >= totalPaginas - 1}
                          onClick={() =>
                            setPaginaVistaPrevia((p) => Math.min(totalPaginas - 1, p + 1))
                          }
                          className="flex size-6 items-center justify-center rounded-md text-[var(--texto-tenue)] transition-colors hover:bg-[var(--superficie-2)] disabled:opacity-30"
                        >
                          <ChevronRightIcon className="size-3.5" strokeWidth={2} />
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="overflow-x-auto rounded-xl border border-[var(--borde)]">
                    <table className="w-full text-[0.82rem]">
                      <thead className="bg-[var(--superficie-2)] text-left">
                        <tr>
                          {imp.columnas.map((c) => (
                            <th
                              key={c}
                              className="whitespace-nowrap px-3 py-2 font-semibold"
                            >
                              {c}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {filasPagina.map((fila, i) => (
                          <tr key={inicio + i} className="border-t border-[var(--borde)]">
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
              );
            })()}
          </div>
        </details>
      )}

      <Link
        to="/importar"
        className="boton boton-fantasma mx-auto w-fit max-w-[42rem] text-[0.85rem]"
      >
        {t.resultadoImportacion.subirOtroArchivo}
      </Link>

      {/* borrado permanente: archivo y, si estaba procesado, sus ventas */}
      <div className="tarjeta mx-auto w-full max-w-[42rem] border-[color-mix(in_srgb,var(--negativo)_35%,var(--borde))] p-5">
        <h2 className="text-[1rem] font-semibold">{t.resultadoImportacion.eliminarEsteArchivo}</h2>
        <p className="mt-1 text-[0.85rem] text-[var(--texto-tenue)]">
          {imp.procesado
            ? t.resultadoImportacion.seBorranArchivoYVentas
            : t.resultadoImportacion.seBorraArchivo}
        </p>
        <label className="mt-3 flex items-center gap-2.5 text-[0.85rem] text-[var(--texto-tenue)]">
          <input
            type="checkbox"
            className="size-4 accent-[var(--negativo)]"
            checked={confirmarBorrado}
            onChange={(e) => setConfirmarBorrado(e.target.checked)}
          />
          {t.comun.accionPermanente}
        </label>
        <Boton
          type="button"
          disabled={!confirmarBorrado}
          onClick={eliminar}
          cargando={eliminando}
          textoCargando={t.resultadoImportacion.eliminandoArchivo}
          className="mt-3 border-[var(--negativo)] text-[var(--negativo)] hover:bg-[color-mix(in_srgb,var(--negativo)_10%,#fff)]"
          variante="secundario"
        >
          <Trash2 className="size-4" strokeWidth={1.75} />
          {t.resultadoImportacion.eliminarArchivoBoton}
        </Boton>
      </div>
    </section>
  );
}
