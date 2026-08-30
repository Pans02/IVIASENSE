import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Building2, Plus, Settings2, Store } from "lucide-react";
import type { DatosNegocio, NegocioResumen } from "@iviasense/tipos";
import { useSesion } from "../../contexto/SesionContexto";
import { Boton } from "../../componentes/Formulario";
import { FormularioNegocio } from "../../componentes/FormularioNegocio";
import { ErrorPeticion, pedir } from "../../utilidades/cliente-api";

export function ListaNegocios() {
  const { negocios, elegirNegocio, recargarNegocios } = useSesion();
  const navegar = useNavigate();
  const [abierto, setAbierto] = useState(false);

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
      abrir(nuevo.id);
    } catch (err) {
      throw new Error(
        err instanceof ErrorPeticion ? err.message : "No se pudo crear el negocio",
      );
    }
  }

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="titulo-pagina">Negocios</h1>
          <p className="sub-pagina">
            {negocios.length === 0
              ? "Registra tu primer negocio para empezar."
              : "Abre uno para ver su resumen o edita su informacion."}
          </p>
        </div>
        {negocios.length > 0 && (
          <Boton type="button" onClick={() => setAbierto((v) => !v)}>
            <Plus className="size-4" strokeWidth={2} />
            Nuevo negocio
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
                textoBoton="Crear negocio"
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
            Un negocio agrupa los datos de una tienda o local. Puedes tener
            varios; cada uno lleva su propio historial.
          </p>
          <Boton type="button" onClick={() => setAbierto(true)}>
            <Plus className="size-4" strokeWidth={2} />
            Crear negocio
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
              className="tarjeta-accion group relative flex items-center gap-4 p-4"
            >
              <button
                type="button"
                onClick={() => abrir(n.id)}
                className="flex min-w-0 flex-1 items-center gap-4 text-left"
              >
                <span className="insignia">
                  <Building2 className="size-5" strokeWidth={1.75} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{n.nombre}</span>
                  <span className="block truncate text-[0.82rem] text-[var(--texto-debil)]">
                    {[n.area ?? n.sector, n.comuna ?? n.region]
                      .filter(Boolean)
                      .join(" · ") || "Sin datos aun"}
                  </span>
                </span>
                <ArrowRight
                  className="size-4 shrink-0 text-[var(--texto-debil)] transition-colors group-hover:text-[var(--acento)]"
                  strokeWidth={1.75}
                />
              </button>
              <Link
                to={`/negocios/${n.id}`}
                title="Editar negocio"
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
