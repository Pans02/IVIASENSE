// Modulo del asistente: solo el chat (Mes 3, Semana 9-10). Los hallazgos
// automaticos y las predicciones son contenido del panel/dashboard, no de la
// conversacion - se mudaron a Panel.tsx en la Semana 17 del rediseno, que
// tambien le dio a esta pagina una barra lateral de conversaciones al estilo
// ChatGPT (antes eran pestañas de texto arriba del chat, una por negocio).
// Cada conversacion queda ligada a UN negocio elegido al crearla, no al que
// este activo en la barra superior - por eso esta pagina ya no depende de
// "negocioActivo" para funcionar, solo de tener al menos un negocio.

import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ChevronsLeft,
  ChevronsRight,
  Plus,
  Send,
  Sparkles,
  Store,
  Trash2,
} from "lucide-react";
import type {
  EstadoCupoIa,
  MensajeChat,
  NegocioResumen,
  ResumenConversacion,
  RespuestaChatIa,
} from "@iviasense/tipos";
import { useSesion } from "../../contexto/SesionContexto";
import { useT } from "../../i18n/contexto";
import { ErrorPeticion, pedir } from "../../utilidades/cliente-api";

/** Largo maximo de una pregunta al chat (igual que en el servidor). */
const MAXIMO_PREGUNTA = 500;
import { useNotificaciones } from "../../componentes/Notificaciones";

// Un color estable por negocio (no aleatorio: el mismo negocio siempre pinta
// igual, para reconocerlo de un vistazo en la barra lateral).
const COLORES_NEGOCIO = [
  "var(--grafico-1)",
  "var(--grafico-2)",
  "var(--grafico-3)",
  "var(--grafico-4)",
  "var(--grafico-5)",
];

function colorDeNegocio(idNegocio: string): string {
  let hash = 0;
  for (let i = 0; i < idNegocio.length; i++) {
    hash = (hash * 31 + idNegocio.charCodeAt(i)) >>> 0;
  }
  return COLORES_NEGOCIO[hash % COLORES_NEGOCIO.length]!;
}

/** Nombre para mostrar de una conversacion: su titulo (el inicio de la
 * primera pregunta) si ya tiene uno, o un rotulo generico mientras esta
 * vacia. */
function nombreConversacion(
  c: ResumenConversacion,
  t: ReturnType<typeof useT>,
): string {
  return c.titulo?.trim() || t.asistente.conversacionSinTitulo;
}

/** Burbuja de un mensaje, con el mismo estilo que ya tenia la maqueta.
 * Las respuestas de la IA llevan el mascote (chat-iviasense.png) al lado,
 * para reconocer de un vistazo quien esta "hablando" (Semana 18). */
function Burbuja({ mensaje }: { mensaje: MensajeChat }) {
  const esUsuario = mensaje.autor === "usuario";
  if (esUsuario) {
    return (
      <div className="ml-auto max-w-[75%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-[var(--chat-acento)] px-3.5 py-2.5 text-[0.9rem] text-[var(--acento-vivo-texto)]">
        {mensaje.contenido}
      </div>
    );
  }
  return (
    <div className="flex max-w-[85%] items-end gap-2">
      <img
        src="/chat-iviasense.png"
        alt=""
        className="size-6 shrink-0 rounded-full"
      />
      <div className="whitespace-pre-wrap rounded-2xl rounded-bl-md bg-[var(--chat-fondo-2)] px-3.5 py-2.5 text-[0.9rem] text-[var(--chat-texto)]">
        {mensaje.contenido}
      </div>
    </div>
  );
}

let contadorLocal = 0;
/** Id temporal para un mensaje optimista, antes de que el servidor confirme. */
function idLocal(): string {
  contadorLocal += 1;
  return `local-${contadorLocal}`;
}

/** Lista de negocios para elegir a cual va a pertenecer una conversacion
 * nueva. Solo se muestra si hay mas de un negocio - con uno solo no hay
 * nada que elegir. */
function SelectorNegocioChat({
  negocios,
  onElegir,
}: {
  negocios: NegocioResumen[];
  onElegir: (idNegocio: string) => void;
}) {
  const t = useT();
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
      <p className="text-[0.95rem] font-medium text-[var(--chat-texto)]">
        {t.asistente.elegirNegocioChat}
      </p>
      <div className="flex w-full max-w-sm flex-col gap-2">
        {negocios.map((n) => (
          <button
            key={n.id}
            type="button"
            onClick={() => onElegir(n.id)}
            className="flex items-center gap-2.5 rounded-xl border border-[var(--chat-borde)] px-4 py-3 text-left text-[0.88rem] text-[var(--chat-texto)] transition-colors hover:border-[var(--chat-acento)] hover:bg-[var(--chat-fondo-2)]"
          >
            <span
              className="size-2.5 shrink-0 rounded-full"
              style={{ background: colorDeNegocio(n.id) }}
            />
            {n.nombre}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Asistente() {
  const { negocios } = useSesion();
  const t = useT();
  const { notificar } = useNotificaciones();

  const [conversaciones, setConversaciones] = useState<ResumenConversacion[]>([]);
  const [idActiva, setIdActiva] = useState<string | null>(null);
  const [mensajes, setMensajes] = useState<MensajeChat[]>([]);
  const [cupo, setCupo] = useState<EstadoCupoIa | null>(null);
  const [cargandoLista, setCargandoLista] = useState(true);
  const [cargandoHistorial, setCargandoHistorial] = useState(false);
  const [enviando, setEnviando] = useState(false);
  // Segundos que lleva esperando la respuesta: el aviso cambia con el tiempo,
  // porque una pregunta con varias partes pide varias herramientas y tarda mas.
  const [esperaSeg, setEsperaSeg] = useState(0);
  useEffect(() => {
    if (!enviando) {
      setEsperaSeg(0);
      return;
    }
    const inicio = Date.now();
    const id = window.setInterval(
      () => setEsperaSeg(Math.floor((Date.now() - inicio) / 1000)),
      1000,
    );
    return () => window.clearInterval(id);
  }, [enviando]);
  const [texto, setTexto] = useState("");
  // Mismo tope que el servidor (ia.esquemas.ts): se avisa antes de enviar.
  const largoPregunta = texto.trim().length;
  const preguntaExcede = largoPregunta > MAXIMO_PREGUNTA;
  const [eligiendoNegocio, setEligiendoNegocio] = useState(false);
  // En celular la lista de conversaciones empieza cerrada y se abre encima del chat.
  const esCelular = () =>
    typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches;
  const [barraAbierta, setBarraAbierta] = useState(() => !esCelular());
  const finRef = useRef<HTMLDivElement>(null);

  const activa = conversaciones.find((c) => c.id === idActiva) ?? null;

  const cargarHistorial = useCallback(async (conv: ResumenConversacion) => {
    setCargandoHistorial(true);
    try {
      setMensajes(
        await pedir<MensajeChat[]>(
          `/negocios/${conv.idNegocio}/ia/conversaciones/${conv.id}`,
        ),
      );
    } catch {
      setMensajes([]);
    } finally {
      setCargandoHistorial(false);
    }
  }, []);

  const cargarTodo = useCallback(async () => {
    setCargandoLista(true);
    try {
      const lista = await pedir<ResumenConversacion[]>("/ia/conversaciones");
      setConversaciones(lista);
      if (negocios[0]) {
        pedir<EstadoCupoIa>(`/negocios/${negocios[0].id}/ia/cupo`)
          .then(setCupo)
          .catch(() => setCupo(null));
      }
      if (lista[0]) {
        setIdActiva(lista[0].id);
        await cargarHistorial(lista[0]);
      }
    } catch {
      setConversaciones([]);
    } finally {
      setCargandoLista(false);
    }
  }, [negocios, cargarHistorial]);

  useEffect(() => {
    cargarTodo();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    finRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [mensajes, enviando]);

  const cupoAgotado = cupo !== null && cupo.restantes <= 0;

  function elegirConversacion(conv: ResumenConversacion) {
    setEligiendoNegocio(false);
    if (esCelular()) setBarraAbierta(false);
    if (conv.id === idActiva || enviando) return;
    setIdActiva(conv.id);
    setMensajes([]);
    cargarHistorial(conv);
  }

  async function crearConversacionEn(idNegocio: string) {
    setEligiendoNegocio(false);
    try {
      const nueva = await pedir<ResumenConversacion>(
        `/negocios/${idNegocio}/ia/conversaciones`,
        { method: "POST" },
      );
      setConversaciones((prev) => [nueva, ...prev]);
      setIdActiva(nueva.id);
      setMensajes([]);
    } catch {
      notificar("error", t.asistente.errorConversacion);
    }
  }

  function nuevaConversacion() {
    if (enviando) return;
    if (esCelular()) setBarraAbierta(false);
    if (negocios.length === 1 && negocios[0]) {
      crearConversacionEn(negocios[0].id);
    } else {
      setEligiendoNegocio(true);
    }
  }

  async function eliminarConversacion(conv: ResumenConversacion, e: React.MouseEvent) {
    e.stopPropagation();
    if (enviando) return;
    const restantes = conversaciones.filter((c) => c.id !== conv.id);
    try {
      await pedir<void>(`/negocios/${conv.idNegocio}/ia/conversaciones/${conv.id}`, {
        method: "DELETE",
      });
      setConversaciones(restantes);
      if (conv.id === idActiva) {
        if (restantes[0]) {
          setIdActiva(restantes[0].id);
          await cargarHistorial(restantes[0]);
        } else {
          setIdActiva(null);
          setMensajes([]);
        }
      }
    } catch {
      notificar("error", t.asistente.errorConversacion);
    }
  }

  async function enviar(pregunta: string) {
    const limpia = pregunta.trim();
    if (!limpia || enviando || cupoAgotado || !activa) return;
    if (limpia.length > MAXIMO_PREGUNTA) {
      notificar("error", t.asistente.preguntaLarga(limpia.length));
      return; // el texto se conserva para que la persona lo acorte
    }

    setTexto("");
    setEnviando(true);
    const idOptimista = idLocal();
    setMensajes((prev) => [
      ...prev,
      { id: idOptimista, autor: "usuario", contenido: limpia, fecha: new Date().toISOString() },
    ]);

    try {
      const resultado = await pedir<RespuestaChatIa>(
        `/negocios/${activa.idNegocio}/ia/chat`,
        {
          method: "POST",
          body: JSON.stringify({ pregunta: limpia, idConversacion: activa.id }),
        },
      );
      setCupo(resultado.cupo);
      setMensajes((prev) => [
        ...prev,
        {
          id: idLocal(),
          autor: "ia",
          contenido: resultado.respuesta,
          fecha: new Date().toISOString(),
        },
      ]);
      // Si era la primera pregunta, el servidor le puso titulo recien ahora:
      // refrescamos la lista para mostrarlo, sin bloquear la pantalla.
      pedir<ResumenConversacion[]>("/ia/conversaciones")
        .then(setConversaciones)
        .catch(() => {});
    } catch (err) {
      setMensajes((prev) => prev.filter((m) => m.id !== idOptimista));
      // Se devuelve lo escrito a la caja: no se pierde la pregunta.
      setTexto((actual) => actual || limpia);
      if (err instanceof ErrorPeticion && err.codigo === "cupo_ia_agotado") {
        setCupo((prev) => (prev ? { ...prev, restantes: 0 } : prev));
        notificar("error", t.asistente.cupoAgotado);
      } else {
        notificar("error", t.asistente.errorChat);
      }
    } finally {
      setEnviando(false);
    }
  }

  if (negocios.length === 0) {
    return (
      <div className="tarjeta-guia mx-auto max-w-md p-8 text-center">
        <h1 className="titulo-pagina">{t.negocios.creaTuPrimerNegocio}</h1>
        <p className="sub-pagina mx-auto max-w-[34ch]">
          {t.negocios.necesitasUnNegocio}
        </p>
        <Link to="/negocios" className="boton boton-primario mt-5">
          {t.negocios.irANegocios}
        </Link>
      </div>
    );
  }

  return (
    <section className="flex flex-col gap-5">
      <div>
        <div className="flex items-center gap-2.5">
          <img
            src="/chat-iviasense.png"
            alt=""
            className="size-9 rounded-xl shadow-[var(--sombra-1)]"
          />
          <h1 className="titulo-pagina">{t.asistente.titulo}</h1>
        </div>
        <p className="sub-pagina">{t.asistente.subtituloGeneral}</p>
      </div>

      <div className="panel-chat relative flex h-[calc(100dvh-13rem)] min-h-[28rem] overflow-hidden md:h-[calc(100vh-14rem)] md:min-h-[32rem]">
        {/* barra lateral de conversaciones, estilo ChatGPT */}
        <div
          className={`absolute inset-y-0 left-0 z-20 flex shrink-0 flex-col border-r border-[var(--chat-borde)] bg-[var(--chat-fondo)] shadow-[var(--sombra-2)] transition-all duration-200 md:static md:z-auto md:shadow-none ${
            barraAbierta ? "w-[min(16rem,85%)] md:w-64" : "invisible w-0 overflow-hidden border-r-0"
          }`}
        >
          <div className="flex items-center justify-between gap-2 p-3">
            <span className="text-[0.78rem] font-semibold uppercase tracking-wide text-[var(--chat-tenue)]">
              {t.asistente.conversaciones}
            </span>
            <button
              type="button"
              onClick={nuevaConversacion}
              disabled={enviando}
              title={t.asistente.nuevaConversacion}
              className="rounded-lg p-1.5 text-[var(--chat-tenue)] transition-colors hover:bg-[var(--chat-fondo-2)] hover:text-[var(--chat-texto)] disabled:opacity-50"
            >
              <Plus className="size-4" strokeWidth={2} />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-2 pb-2">
            {cargandoLista ? (
              <p className="px-2 py-3 text-[0.8rem] text-[var(--chat-tenue)]">
                {t.asistente.cargandoConversacion}
              </p>
            ) : conversaciones.length === 0 ? (
              <p className="px-2 py-3 text-[0.8rem] text-[var(--chat-tenue)]">
                {t.asistente.sinConversacionesAun}
              </p>
            ) : (
              conversaciones.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => elegirConversacion(c)}
                  className={`group mb-1 flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left transition-colors ${
                    c.id === idActiva
                      ? "bg-[var(--chat-fondo-2)]"
                      : "hover:bg-[var(--chat-fondo-2)]/60"
                  }`}
                >
                  <span
                    className="size-2 shrink-0 rounded-full"
                    style={{ background: colorDeNegocio(c.idNegocio) }}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[0.85rem] text-[var(--chat-texto)]">
                      {nombreConversacion(c, t)}
                    </span>
                    <span className="block truncate text-[0.72rem] text-[var(--chat-tenue)]">
                      {c.nombreNegocio}
                    </span>
                  </span>
                  <Trash2
                    onClick={(e) => eliminarConversacion(c, e)}
                    aria-label={t.asistente.eliminarConversacion}
                    className="size-4 shrink-0 text-[var(--chat-tenue)] transition-opacity hover:text-[var(--negativo)] md:size-3.5 md:opacity-0 md:group-hover:opacity-100"
                    strokeWidth={1.75}
                  />
                </button>
              ))
            )}
          </div>
        </div>

        {/* zona de chat */}
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <div className="flex items-center gap-2 border-b border-[var(--chat-borde)] p-2.5">
            <button
              type="button"
              onClick={() => setBarraAbierta((v) => !v)}
              title={barraAbierta ? t.asistente.colapsarBarra : t.asistente.expandirBarra}
              aria-label={barraAbierta ? t.asistente.colapsarBarra : t.asistente.expandirBarra}
              className="rounded-lg p-2 md:p-1.5 text-[var(--chat-tenue)] transition-colors hover:bg-[var(--chat-fondo-2)] hover:text-[var(--chat-texto)]"
            >
              {barraAbierta ? (
                <ChevronsLeft className="size-4" strokeWidth={1.75} />
              ) : (
                <ChevronsRight className="size-4" strokeWidth={1.75} />
              )}
            </button>
            {activa && (
              <span className="flex min-w-0 items-center gap-1.5 truncate text-[0.8rem] text-[var(--chat-tenue)]">
                <Store className="size-3.5" strokeWidth={1.75} />
                <span
                  className="size-2 shrink-0 rounded-full"
                  style={{ background: colorDeNegocio(activa.idNegocio) }}
                />
                {activa.nombreNegocio}
              </span>
            )}
            {!barraAbierta && (
              <button
                type="button"
                onClick={nuevaConversacion}
                disabled={enviando}
                title={t.asistente.nuevaConversacion}
                className="ml-auto flex shrink-0 items-center gap-1 rounded-full border border-[var(--chat-borde)] px-2.5 py-1.5 text-[0.78rem] text-[var(--chat-tenue)] transition-colors hover:border-[var(--chat-acento)] hover:text-[var(--chat-texto)] disabled:opacity-50"
              >
                <Plus className="size-3.5" strokeWidth={2} />
                {t.asistente.nuevaConversacion}
              </button>
            )}
          </div>

          {eligiendoNegocio ? (
            <SelectorNegocioChat negocios={negocios} onElegir={crearConversacionEn} />
          ) : !activa ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
              <img src="/chat-iviasense.png" alt="" className="size-16 rounded-2xl" />
              <p className="text-[0.9rem] text-[var(--chat-tenue)]">
                {t.asistente.sinConversacionesAun}
              </p>
              <button type="button" onClick={nuevaConversacion} className="boton boton-primario">
                <Plus className="size-4" strokeWidth={2} />
                {t.asistente.nuevaConversacion}
              </button>
            </div>
          ) : (
            <>
              <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-3 sm:p-5">
                {cargandoHistorial ? (
                  <p className="text-[0.85rem] text-[var(--chat-tenue)]">
                    {t.asistente.cargandoConversacion}
                  </p>
                ) : (
                  <>
                    {mensajes.length === 0 && (
                      <div>
                        <p className="mb-2 text-[0.9rem] text-[var(--chat-tenue)]">
                          {t.asistente.conversacionVacia}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {t.asistente.ejemplosPregunta.map((q) => (
                            <button
                              key={q}
                              type="button"
                              onClick={() => enviar(q)}
                              className="rounded-full border border-[var(--chat-borde)] px-3 py-1.5 text-left text-[0.82rem] text-[var(--chat-tenue)] transition-colors hover:border-[var(--chat-acento)] hover:text-[var(--chat-texto)]"
                            >
                              {q}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    {mensajes.map((m) => (
                      <Burbuja key={m.id} mensaje={m} />
                    ))}
                    {enviando && (
                      <div className="max-w-[85%] rounded-2xl rounded-bl-md bg-[var(--chat-fondo-2)] px-3.5 py-2.5 text-[0.85rem] italic text-[var(--chat-tenue)]">
                        {esperaSeg >= 25
                          ? t.asistente.esperaLarga
                          : esperaSeg >= 8
                            ? t.asistente.esperaMedia
                            : t.asistente.pensando}
                      </div>
                    )}
                  </>
                )}
                <div ref={finRef} />
              </div>

              <div className="border-t border-[var(--chat-borde)] p-3">
                {cupo && (
                  <p
                    className={`mb-2 text-[0.78rem] ${
                      cupoAgotado
                        ? "text-[var(--negativo)]"
                        : cupo.restantes <= 2
                          ? "text-[var(--dorado)]"
                          : "text-[var(--chat-tenue)]"
                    }`}
                  >
                    {cupoAgotado ? t.asistente.cupoAgotado : t.asistente.cupoRestante(cupo.restantes)}
                  </p>
                )}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    enviar(texto);
                  }}
                  className="flex items-center gap-2 rounded-xl border border-[var(--chat-borde)] bg-[var(--chat-fondo-2)] px-3.5 py-2.5"
                >
                  <Sparkles
                    className="size-4 shrink-0 text-[var(--chat-acento)]"
                    strokeWidth={1.75}
                  />
                  <input
                    value={texto}
                    onChange={(e) => setTexto(e.target.value)}
                    disabled={enviando || cupoAgotado || cargandoHistorial}
                    placeholder={t.asistente.placeholderChat}
                    className="min-w-0 flex-1 bg-transparent py-1 text-base sm:text-[0.9rem] text-[var(--chat-texto)] outline-none placeholder:text-[var(--chat-tenue)] disabled:opacity-60"
                  />
                  <button
                    type="submit"
                    disabled={enviando || cupoAgotado || cargandoHistorial || !texto.trim() || preguntaExcede}
                    aria-label="Enviar"
                    className="-m-2 shrink-0 p-2 disabled:opacity-40"
                  >
                    <Send className="size-4 text-[var(--chat-tenue)]" strokeWidth={1.75} />
                  </button>
                </form>
                {largoPregunta > 200 && !preguntaExcede && (
                  <p className="mt-1.5 text-xs text-[var(--chat-tenue)]">
                    {t.asistente.avisoPreguntaLarga}
                  </p>
                )}
                {largoPregunta > MAXIMO_PREGUNTA - 100 && (
                  <p
                    aria-live="polite"
                    className={`mt-1.5 text-right text-xs ${
                      preguntaExcede ? "font-medium text-red-500" : "text-[var(--chat-tenue)]"
                    }`}
                  >
                    {preguntaExcede
                      ? t.asistente.preguntaLarga(largoPregunta)
                      : t.asistente.contadorPregunta(largoPregunta, MAXIMO_PREGUNTA)}
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <p className="text-xs text-[var(--texto-debil)]">{t.asistente.piePagina}</p>
        <Link
          to="/glosario"
          className="text-xs font-medium text-[var(--acento-fuerte)] hover:underline"
        >
          {t.asistente.verGlosario}
        </Link>
      </div>
    </section>
  );
}
