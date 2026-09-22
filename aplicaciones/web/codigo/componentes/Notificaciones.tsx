// Sistema de notificaciones (toasts): la forma de decirle al usuario "que
// esta pasando" durante una operacion, sin bloquear la pantalla con una
// alerta. Se usa desde cualquier pagina con el hook useNotificaciones().
//
// Patrones que resuelve:
//   - Confirmar que algo se guardo/creo/elimino (exito, se cierra solo).
//   - Avisar que algo fallo (error, se queda un poco mas).
//   - Mostrar una operacion en curso y luego "resolverla" al mismo toast
//     (carga -> exito/error), en vez de mostrar un mensaje nuevo aparte.

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, CircleAlert, Info, LoaderCircle, X } from "lucide-react";
import { useT } from "../i18n/contexto";

type TipoAviso = "exito" | "error" | "info" | "carga";

interface Toast {
  id: number;
  tipo: TipoAviso;
  mensaje: string;
  duracionMs: number | null; // null = no se cierra solo (ej. "carga")
}

const DURACIONES: Record<TipoAviso, number | null> = {
  exito: 4200,
  info: 4200,
  error: 6500,
  carga: null,
};

interface ContextoNotificaciones {
  notificar: (tipo: TipoAviso, mensaje: string) => number;
  actualizar: (id: number, tipo: TipoAviso, mensaje: string) => void;
  cerrar: (id: number) => void;
}

const Contexto = createContext<ContextoNotificaciones | null>(null);

export function NotificacionesProveedor({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const contador = useRef(0);
  const temporizadores = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const programarCierre = useCallback((id: number, duracionMs: number | null) => {
    const previo = temporizadores.current.get(id);
    if (previo) clearTimeout(previo);
    if (duracionMs === null) return;
    const t = setTimeout(() => {
      setToasts((prev) => prev.filter((x) => x.id !== id));
      temporizadores.current.delete(id);
    }, duracionMs);
    temporizadores.current.set(id, t);
  }, []);

  const notificar = useCallback(
    (tipo: TipoAviso, mensaje: string) => {
      const id = ++contador.current;
      const duracionMs = DURACIONES[tipo];
      setToasts((prev) => [...prev, { id, tipo, mensaje, duracionMs }]);
      programarCierre(id, duracionMs);
      return id;
    },
    [programarCierre],
  );

  const actualizar = useCallback(
    (id: number, tipo: TipoAviso, mensaje: string) => {
      const duracionMs = DURACIONES[tipo];
      setToasts((prev) =>
        prev.map((t) => (t.id === id ? { ...t, tipo, mensaje, duracionMs } : t)),
      );
      programarCierre(id, duracionMs);
    },
    [programarCierre],
  );

  const cerrar = useCallback((id: number) => {
    const t = temporizadores.current.get(id);
    if (t) clearTimeout(t);
    temporizadores.current.delete(id);
    setToasts((prev) => prev.filter((x) => x.id !== id));
  }, []);

  const valor = useMemo(
    () => ({ notificar, actualizar, cerrar }),
    [notificar, actualizar, cerrar],
  );

  return (
    <Contexto.Provider value={valor}>
      {children}
      <div className="pila-toasts" role="status" aria-live="polite">
        <AnimatePresence initial={false}>
          {toasts.map((t) => (
            <ToastItem key={t.id} toast={t} onCerrar={() => cerrar(t.id)} />
          ))}
        </AnimatePresence>
      </div>
    </Contexto.Provider>
  );
}

const ICONOS: Record<TipoAviso, typeof CheckCircle2> = {
  exito: CheckCircle2,
  error: CircleAlert,
  info: Info,
  carga: LoaderCircle,
};

function ToastItem({ toast, onCerrar }: { toast: Toast; onCerrar: () => void }) {
  const Icono = ICONOS[toast.tipo];
  const t = useT();
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: -10, x: 24, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, x: 0, scale: 1 }}
      exit={{ opacity: 0, x: 40, scale: 0.96, transition: { duration: 0.18 } }}
      transition={{ duration: 0.28, ease: [0.2, 0.7, 0.3, 1] }}
      className={`toast toast-${toast.tipo}`}
    >
      <Icono
        className={`size-4.5 shrink-0 ${toast.tipo === "carga" ? "animate-spin" : ""}`}
        strokeWidth={1.75}
      />
      <span className="flex-1 text-[0.86rem] leading-snug">{toast.mensaje}</span>
      <button
        type="button"
        onClick={onCerrar}
        aria-label={t.comun.cerrarNotificacion}
        className="toast-cerrar"
      >
        <X className="size-3.5" strokeWidth={2} />
      </button>
      {toast.duracionMs && (
        <span
          className="toast-barra"
          style={{ animationDuration: `${toast.duracionMs}ms` }}
        />
      )}
    </motion.div>
  );
}

/** Hook para disparar notificaciones desde cualquier pagina. */
export function useNotificaciones(): ContextoNotificaciones {
  const ctx = useContext(Contexto);
  if (!ctx) {
    throw new Error("useNotificaciones debe usarse dentro de NotificacionesProveedor");
  }
  return ctx;
}
