import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Building2, Plus, Settings2, Store } from "lucide-react";
import type { DatosNegocio, NegocioResumen } from "@iviasense/tipos";
import { useSesion } from "../../contexto/SesionContexto";
import { useT } from "../../i18n/contexto";
import { Boton } from "../../componentes/Formulario";
import { FormularioNegocio } from "../../componentes/FormularioNegocio";
import { useNotificaciones } from "../../componentes/Notificaciones";
import { ErrorPeticion, pedir } from "../../utilidades/cliente-api";

function primerNombre(nombreCompleto: string | undefined): string {
  return nombreCompleto?.trim().split(/\s+/)[0] ?? "";
}

export function ListaNegocios() {
  const { usuario, negocios, elegirNegocio, recargarNegocios } = useSesion();
  const navegar = useNavigate();
  const { notificar } = useNotificaciones();
  const [abierto, setAbierto] = useState(false);
  const t = useT();

  function abrir(id: string) {
    elegirNegocio(id);
    navegar("/panel");
  }

  async function crear(datos: DatosNegocio) {
    try {
      const nuevo = await pedir<NegocioResumen>("/negocios", {
        method: "POST",
        body: JSON.stringify(datos),
      });
      await recargarNegocios();
      setAbierto(false);
      notificar("exito", t.negocios.creadoExito(nuevo.nombre));
      abrir(nuevo.id);
    } catch (err) {
      throw new Error(
        err instanceof ErrorPeticion ? err.message : t.negocios.noSePudoCrear,
      );
    }
  }

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-center gap-4">
          {/* logo-iviasense.png: el emblema, mas grande aca y al lado del
              saludo (Semana 18) - nombre-iviasense.png (con el nombre
              completo) queda para el hero publico de Inicio.tsx. */}
          <img
            src="/logo-iviasense.png"
            alt=""
            className="size-14 shrink-0 rounded-2xl shadow-[var(--sombra-1)] sm:size-16"
          />
          <div>
            {usuario?.nombre && (
              <p className="mb-1 text-[0.9rem] font-medium text-[var(--acento-fuerte)]">
                {t.negocios.bienvenida(primerNombre(usuario.nombre))}
              </p>
            )}
            <h1 className="titulo-pagina">{t.negocios.tituloLista}</h1>
            <p className="sub-pagina">
              {negocios.length === 0
                ? t.negocios.subtituloSinNegocios
                : t.negocios.subtituloConNegocios}
            </p>
          </div>
        </div>
        {negocios.length > 0 && (
          <Boton type="button" onClick={() => setAbierto((v) => !v)}>
            <Plus className="size-4" strokeWidth={2} />
            {t.negocios.nuevoNegocio}
          </Boton>
        )}
      </div>

      <AnimatePresence initial={false}>
        {abierto && (
          <motion.div
            key="form"
            initial={{ opacity: 0, y: -8, height: 0 }}
            animate={{ opacity: 1, y: 0, height: "auto" }}
            exit={{ opacity: 0, y: -8, height: 0 }}
            transition={{ duration: 0.24, ease: [0.2, 0.7, 0.3, 1] }}
            className="overflow-hidden"
          >
            <div className="tarjeta p-5">
              <FormularioNegocio
                textoBoton={t.negocios.crearNegocio}
                onGuardar={crear}
                onCancelar={() => setAbierto(false)}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {negocios.length === 0 && !abierto ? (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="tarjeta-guia flex flex-col items-center gap-4 px-6 py-14 text-center"
        >
          <span className="insignia">
            <Store className="size-5" strokeWidth={1.75} />
          </span>
          <p className="max-w-[38ch] text-[0.95rem] text-[var(--texto-tenue)]">
            {t.negocios.agrupaDatos}
          </p>
          <Boton type="button" onClick={() => setAbierto(true)}>
            <Plus className="size-4" strokeWidth={2} />
            {t.negocios.crearNegocio}
          </Boton>
        </motion.div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {negocios.map((n, i) => (
            <motion.div
              key={n.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, delay: i * 0.04, ease: "easeOut" }}
              className="tarjeta-accion group relative flex flex-col gap-3 p-4"
            >
              <button
                type="button"
                onClick={() => abrir(n.id)}
                className="flex min-w-0 flex-1 items-start gap-4 text-left"
              >
                <span className="insignia shrink-0">
                  <Building2 className="size-5" strokeWidth={1.75} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="block truncate font-semibold">{n.nombre}</span>
                    {n.anioInicio && (
                      <span className="shrink-0 text-[0.72rem] text-[var(--texto-debil)]">
                        {t.negocios.desdeAnio(n.anioInicio)}
                      </span>
                    )}
                  </span>
                  <span className="block truncate text-[0.82rem] text-[var(--texto-debil)]">
                    {[n.area ?? n.sector, n.comuna ?? n.region]
                      .filter(Boolean)
                      .join(" · ") || t.negocios.sinDatosAun}
                  </span>
                  {n.descripcion && (
                    <span className="mt-1 line-clamp-2 block text-[0.8rem] text-[var(--texto-tenue)]">
                      {n.descripcion}
                    </span>
                  )}
                </span>
                <ArrowRight
                  className="mt-1 size-4 shrink-0 text-[var(--texto-debil)] transition-colors group-hover:text-[var(--acento)]"
                  strokeWidth={1.75}
                />
              </button>
              <Link
                to={`/negocios/${n.id}`}
                title={t.negocios.editarNegocioTitulo}
                className="absolute right-2 top-2 rounded-md p-1.5 text-[var(--texto-debil)] opacity-0 transition-all hover:bg-[var(--superficie-2)] hover:text-[var(--texto)] focus-visible:opacity-100 group-hover:opacity-100"
              >
                <Settings2 className="size-4" strokeWidth={1.75} />
              </Link>
            </motion.div>
          ))}
        </div>
      )}
    </section>
  );
}
