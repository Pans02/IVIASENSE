// Marco de la zona privada: barra superior fija con la marca, el selector de
// negocio, la navegacion y el cierre de sesion.

import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ChartNoAxesColumn, LayoutGrid, LogOut } from "lucide-react";
import { useSesion } from "../contexto/SesionContexto";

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

  async function salir() {
    await cerrarSesion();
    navegar("/acceso", { replace: true });
  }

  const claseEnlace = ({ isActive }: { isActive: boolean }) =>
    `nav-enlace ${isActive ? "activo" : ""}`;

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-[var(--borde)] bg-[color-mix(in_srgb,var(--fondo)_88%,transparent)] backdrop-blur">
        <div className="mx-auto flex h-13 max-w-[1180px] items-center gap-5 px-6">
          <span className="marca text-[0.9rem]">
            <span className="marca-glifo" aria-hidden="true" />
            IVIASENSE
          </span>

          <nav className="flex items-center gap-1">
            <NavLink to="/panel" className={claseEnlace}>
              <ChartNoAxesColumn className="size-4" strokeWidth={1.75} />
              Panel
            </NavLink>
            <NavLink to="/negocios" className={claseEnlace}>
              <LayoutGrid className="size-4" strokeWidth={1.75} />
              Negocios
            </NavLink>
          </nav>

          <div className="ml-auto flex items-center gap-3">
            {negocios.length > 0 && (
              <select
                aria-label="Negocio activo"
                value={negocioActivo?.id ?? ""}
                onChange={(e) => elegirNegocio(e.target.value)}
                className="select-minimo max-w-[13rem]"
              >
                {negocios.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.nombre}
                  </option>
                ))}
              </select>
            )}

            <span className="h-5 w-px bg-[var(--borde)]" aria-hidden="true" />

            <span className="avatar" title={usuario?.nombre}>
              {usuario ? iniciales(usuario.nombre) : "--"}
            </span>
            <button
              type="button"
              onClick={salir}
              className="boton boton-fantasma h-8 px-2"
            >
              <LogOut className="size-4" strokeWidth={1.75} />
              Salir
            </button>
          </div>
        </div>
      </header>

      <motion.main
        key={ubicacion.pathname}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18, ease: "easeOut" }}
        className="mx-auto max-w-[1180px] px-6 py-9"
      >
        <Outlet />
      </motion.main>
    </div>
  );
}
