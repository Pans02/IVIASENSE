// Marco de la zona privada: barra superior con la marca, la navegacion, el
// selector de negocio, el asistente y el cierre de sesion.

import { useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { LayoutGrid, LineChart, LogOut, Sparkles } from "lucide-react";
import { useSesion } from "../contexto/SesionContexto";
import { Asistente } from "./Asistente";

function iniciales(nombre: string): string {
  return nombre
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

export function Disposicion() {
  const { usuario, negocios, negocioActivo, elegirNegocio, cerrarSesion } =
    useSesion();
  const navegar = useNavigate();
  const ubicacion = useLocation();
  const [asistente, setAsistente] = useState(false);

  async function salir() {
    await cerrarSesion();
    navegar("/acceso", { replace: true });
  }

  const claseEnlace = ({ isActive }: { isActive: boolean }) =>
    `nav-enlace ${isActive ? "activo" : ""}`;

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-[var(--borde)] bg-[color-mix(in_srgb,var(--superficie)_86%,transparent)] backdrop-blur">
        <div className="mx-auto flex h-14 max-w-[1200px] items-center gap-5 px-6">
          <span className="marca">
            <span className="marca-glifo" aria-hidden="true" />
            IVIASENSE
          </span>

          <nav className="hidden items-center gap-1 sm:flex">
            <NavLink to="/panel" className={claseEnlace}>
              <LineChart className="size-4" strokeWidth={1.75} />
              Resumen
            </NavLink>
            <NavLink to="/negocios" className={claseEnlace}>
              <LayoutGrid className="size-4" strokeWidth={1.75} />
              Negocios
            </NavLink>
          </nav>

          <div className="ml-auto flex items-center gap-2.5">
            {negocios.length > 0 && (
              <select
                aria-label="Negocio activo"
                value={negocioActivo?.id ?? ""}
                onChange={(e) => elegirNegocio(e.target.value)}
                className="select-minimo max-w-[12rem]"
              >
                {negocios.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.nombre}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={() => setAsistente(true)}
              className="boton boton-secundario h-9 px-3"
            >
              <Sparkles
                className="size-4 text-[var(--acento)]"
                strokeWidth={1.75}
              />
              <span className="hidden md:inline">Asistente</span>
            </button>

            <span className="hidden h-6 w-px bg-[var(--borde)] sm:block" aria-hidden="true" />
            <span className="avatar" title={usuario?.nombre}>
              {usuario ? iniciales(usuario.nombre) : "--"}
            </span>
            <button
              type="button"
              onClick={salir}
              aria-label="Cerrar sesion"
              className="boton boton-fantasma h-9 px-2"
            >
              <LogOut className="size-4" strokeWidth={1.75} />
              <span className="hidden lg:inline">Salir</span>
            </button>
          </div>
        </div>
      </header>

      <motion.main
        key={ubicacion.pathname}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: "easeOut" }}
        className="mx-auto max-w-[1200px] px-6 py-9"
      >
        <Outlet />
      </motion.main>

      <Asistente abierto={asistente} onCerrar={() => setAsistente(false)} />
    </div>
  );
}
