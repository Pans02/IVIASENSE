// Modulo del asistente: solo el chat (Mes 3, Semana 9-10). Los hallazgos
// automaticos y las predicciones son contenido del panel/dashboard, no de la
// conversacion - se mudaron a Panel.tsx en la Semana 17 del rediseno.

import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Plus, Send, Sparkles, X } from "lucide-react";
import type {
  EstadoCupoIa,
  MensajeChat,
  ResumenConversacion,
  RespuestaChatIa,
} from "@iviasense/tipos";
import { useSesion } from "../../contexto/SesionContexto";
import { useT } from "../../i18n/contexto";
import { ErrorPeticion, pedir } from "../../utilidades/cliente-api";
import { useNotificaciones } from "../../componentes/Notificaciones";

/** Burbuja de un mensaje, con el mismo estilo que ya tenia la maqueta. */
function Burbuja({ mensaje }: { mensaje: MensajeChat }) {
  const esUsuario = mensaje.autor === "usuario";
  return (
    <div
      className={
        esUsuario
          ? "ml-auto max-w-[75%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-[var(--oscuro-acento)] px-3.5 py-2.5 text-[0.9rem] text-[#06322c]"
          : "max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-bl-md bg-[var(--oscuro-2)] px-3.5 py-2.5 text-[0.9rem] text-[var(--oscuro-texto)]"
      }
    >
      {mensaje.contenido}
    </div>
  );
}

let contadorLocal = 0;
/** Id temporal para un mensaje optimista, antes de que el servidor confirme. */
function idLocal(): string {
  contadorLocal += 1;
  return `local-${contadorLocal}`;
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

function Conversacion({ idNegocio }: { idNegocio: string }) {
  const t = useT();
  const { notificar } = useNotificaciones();
  const [conversaciones, setConversaciones] = useState<ResumenConversacion[]>([]);
  const [idActiva, setIdActiva] = useState<string | null>(null);
  const [mensajes, setMensajes] = useState<MensajeChat[]>([]);
  const [cupo, setCupo] = useState<EstadoCupoIa | null>(null);
  const [cargando, setCargando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [texto, setTexto] = useState("");
  const finRef = useRef<HTMLDivElement>(null);

  const cargarHistorial = useCallback(
    async (idConversacion: string) => {
      try {
        setMensajes(
          await pedir<MensajeChat[]>(
            `/negocios/${idNegocio}/ia/conversaciones/${idConversacion}`,
          ),
        );
      } catch {
        setMensajes([]);
      }
    },
    [idNegocio],
  );

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const [lista, estadoCupo] = await Promise.all([
        pedir<ResumenConversacion[]>(`/negocios/${idNegocio}/ia/conversaciones`),
        pedir<EstadoCupoIa>(`/negocios/${idNegocio}/ia/cupo`),
      ]);
      setConversaciones(lista);
      setCupo(estadoCupo);
      if (lista[0]) {
        setIdActiva(lista[0].id);
        await cargarHistorial(lista[0].id);
      } else {
        setIdActiva(null);
        setMensajes([]);
      }
    } catch {
      setConversaciones([]);
      setIdActiva(null);
      setMensajes([]);
      setCupo(null);
    } finally {
      setCargando(false);
    }
  }, [idNegocio, cargarHistorial]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  useEffect(() => {
    finRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [mensajes, enviando]);

  const cupoAgotado = cupo !== null && cupo.restantes <= 0;

  async function elegirConversacion(id: string) {
    if (id === idActiva || enviando) return;
    setIdActiva(id);
    setMensajes([]);
    await cargarHistorial(id);
  }

  async function nuevaConversacion() {
    if (enviando) return;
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

  async function eliminarConversacion(id: string, e: React.MouseEvent) {
    e.stopPropagation();
    if (enviando) return;
    const restantes = conversaciones.filter((c) => c.id !== id);
    try {
      await pedir<void>(`/negocios/${idNegocio}/ia/conversaciones/${id}`, {
        method: "DELETE",
      });
      setConversaciones(restantes);
      if (id === idActiva) {
        if (restantes[0]) {
          setIdActiva(restantes[0].id);
          await cargarHistorial(restantes[0].id);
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
    if (!limpia || enviando || cupoAgotado) return;

    setTexto("");
    setEnviando(true);
    const idOptimista = idLocal();
    const primerMensaje = mensajes.length === 0;
    setMensajes((prev) => [
      ...prev,
      { id: idOptimista, autor: "usuario", contenido: limpia, fecha: new Date().toISOString() },
    ]);

    try {
      const resultado = await pedir<RespuestaChatIa>(`/negocios/${idNegocio}/ia/chat`, {
        method: "POST",
        body: JSON.stringify({ pregunta: limpia, idConversacion: idActiva ?? undefined }),
      });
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
      // Si era la primera pregunta (de un chat nuevo o de uno vacio), el
      // servidor le puso titulo o creo la conversacion recien ahora:
      // refrescamos la lista para mostrarlo, sin bloquear la pantalla.
      if (primerMensaje || idActiva !== resultado.idConversacion) {
        setIdActiva(resultado.idConversacion);
        pedir<ResumenConversacion[]>(`/negocios/${idNegocio}/ia/conversaciones`)
          .then(setConversaciones)
          .catch(() => {});
      }
    } catch (err) {
      setMensajes((prev) => prev.filter((m) => m.id !== idOptimista));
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

  return (
    <div className="panel-oscuro flex min-h-[24rem] flex-col overflow-hidden">
      <div className="flex items-center gap-2 border-b border-[var(--oscuro-borde)] p-2.5">
        <div className="flex flex-1 gap-1.5 overflow-x-auto">
          {conversaciones.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => elegirConversacion(c.id)}
              title={nombreConversacion(c, t)}
              className={`group flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[0.78rem] transition-colors ${
                c.id === idActiva
                  ? "border-[var(--oscuro-acento)] bg-[var(--oscuro-2)] text-[var(--oscuro-texto)]"
                  : "border-[var(--oscuro-borde)] text-[var(--oscuro-tenue)] hover:text-[var(--oscuro-texto)]"
              }`}
            >
              <span className="max-w-[9rem] truncate">{nombreConversacion(c, t)}</span>
              <X
                onClick={(e) => eliminarConversacion(c.id, e)}
                aria-label={t.asistente.eliminarConversacion}
                className="size-3 shrink-0 opacity-0 transition-opacity hover:text-[var(--negativo)] group-hover:opacity-100"
                strokeWidth={2}
              />
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={nuevaConversacion}
          disabled={enviando}
          title={t.asistente.nuevaConversacion}
          className="flex shrink-0 items-center gap-1 rounded-full border border-[var(--oscuro-borde)] px-2.5 py-1.5 text-[0.78rem] text-[var(--oscuro-tenue)] transition-colors hover:border-[var(--oscuro-acento)] hover:text-[var(--oscuro-texto)] disabled:opacity-50"
        >
          <Plus className="size-3.5" strokeWidth={2} />
          {t.asistente.nuevaConversacion}
        </button>
      </div>
      <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-5">
        {cargando ? (
          <p className="text-[0.85rem] text-[var(--oscuro-tenue)]">
            {t.asistente.cargandoConversacion}
          </p>
        ) : (
          <>
            {mensajes.length === 0 && (
              <div>
                <p className="mb-2 text-[0.9rem] text-[var(--oscuro-tenue)]">
                  {t.asistente.conversacionVacia}
                </p>
                <div className="flex flex-wrap gap-2">
                  {t.asistente.ejemplosPregunta.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => enviar(q)}
                      className="rounded-full border border-[var(--oscuro-borde)] px-3 py-1.5 text-left text-[0.82rem] text-[var(--oscuro-tenue)] transition-colors hover:border-[var(--oscuro-acento)] hover:text-[var(--oscuro-texto)]"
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
              <div className="max-w-[85%] rounded-2xl rounded-bl-md bg-[var(--oscuro-2)] px-3.5 py-2.5 text-[0.85rem] italic text-[var(--oscuro-tenue)]">
                {t.asistente.pensando}
              </div>
            )}
          </>
        )}
        <div ref={finRef} />
      </div>

      <div className="border-t border-[var(--oscuro-borde)] p-3">
        {cupo && (
          <p
            className={`mb-2 text-[0.78rem] ${
              cupoAgotado
                ? "text-[var(--negativo)]"
                : cupo.restantes <= 2
                  ? "text-[var(--dorado)]"
                  : "text-[var(--oscuro-tenue)]"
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
          className="flex items-center gap-2 rounded-xl border border-[var(--oscuro-borde)] bg-[var(--oscuro-2)] px-3.5 py-2.5"
        >
          <Sparkles
            className="size-4 shrink-0 text-[var(--oscuro-acento)]"
            strokeWidth={1.75}
          />
          <input
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            disabled={enviando || cupoAgotado || cargando}
            placeholder={t.asistente.placeholderChat}
            className="flex-1 bg-transparent text-[0.9rem] text-[var(--oscuro-texto)] outline-none placeholder:text-[var(--oscuro-tenue)] disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={enviando || cupoAgotado || cargando || !texto.trim()}
            aria-label="Enviar"
            className="shrink-0 disabled:opacity-40"
          >
            <Send className="size-4 text-[var(--oscuro-tenue)]" strokeWidth={1.75} />
          </button>
        </form>
      </div>
    </div>
  );
}

export function Asistente() {
  const { negocioActivo, negocios, elegirNegocio } = useSesion();
  const t = useT();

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

  if (!negocioActivo) {
    return (
      <section className="flex flex-col gap-4">
        <div>
          <h1 className="titulo-pagina">{t.panel.eligeNegocio}</h1>
          <p className="sub-pagina">{t.panel.seleccionaCual}</p>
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

  return (
    <section className="flex flex-col gap-5">
      <div>
        <h1 className="titulo-pagina">{t.asistente.titulo}</h1>
        <p className="sub-pagina">
          {t.asistente.subtitulo1} <b>{negocioActivo.nombre}</b>, {t.asistente.subtitulo2}
        </p>
      </div>

      <Conversacion idNegocio={negocioActivo.id} />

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
