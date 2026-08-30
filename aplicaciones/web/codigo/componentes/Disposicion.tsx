// Marco de la zona privada: barra superior verdinegra con la marca, el
// selector de negocio, la navegacion (Negocios, Asistente) y el menu de cuenta.

import { useState } from "react";
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { motion } from "framer-motion";
import {
  LayoutGrid,
  LogOut,
  Sparkles,
  Store,
  UserRound,
} from "lucide-react";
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
  const [menu, setMenu] = useState(false);

  async function salir() {
    setMenu(false);
    await cerrarSesion();
    navegar("/acceso", { replace: true });
  }

  function cambiarNegocio(id: string) {
    elegirNegocio(id);
    navegar("/panel");
  }

  const claseEnlace = ({ isActive }: { isActive: boolean }) =>
    `nav-enlace ${isActive ? "activo" : ""}`;

  return (
    <div className="min-h-screen">
      <header className="barra-nav sticky top-0 z-30">
        <div className="mx-auto flex h-14 max-w-[1200px] items-center gap-4 px-6">
          <Link
            to={negocioActivo ? "/panel" : "/negocios"}
            className="marca text-[var(--oscuro-texto)]"
          >
            <span className="marca-glifo" aria-hidden="true" />
            IVIASENSE
          </Link>

          {negocioActivo && (
            <span
              className="flex items-center gap-1.5 rounded-lg px-1 text-[0.78rem]"
              style={{ color: "var(--oscuro-tenue)" }}
            >
              <Store className="size-3.5" strokeWidth={1.75} />
              {negocios.length > 1 ? (
                <select
                  aria-label="Cambiar de negocio"
                  value={negocioActivo.id}
                  onChange={(e) => cambiarNegocio(e.target.value)}
                  className="select-oscuro max-w-[11rem]"
                >
                  {negocios.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.nombre}
                    </option>
                  ))}
                </select>
              ) : (
                <span
                  className="font-medium"
                  style={{ color: "var(--oscuro-texto)" }}
                >
                  {negocioActivo.nombre}
                </span>
              )}
            </span>
          )}

          <nav className="ml-auto flex items-center gap-1">
            <NavLink to="/negocios" className={claseEnlace}>
              <LayoutGrid className="size-4" strokeWidth={1.75} />
              <span className="hidden sm:inline">Negocios</span>
            </NavLink>
            <NavLink to="/asistente" className={claseEnlace}>
              <Sparkles className="size-4" strokeWidth={1.75} />
              <span className="hidden sm:inline">Asistente</span>
            </NavLink>
          </nav>

          <div className="relative">
            <button
              type="button"
              onClick={() => setMenu((v) => !v)}
              className="avatar"
              aria-haspopup="menu"
              aria-expanded={menu}
              title={usuario?.nombre}
            >
              {usuario ? iniciales(usuario.nombre) : "--"}
            </button>

            {menu && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setMenu(false)}
                />
                <div
                  role="menu"
                  className="tarjeta absolute right-0 top-11 z-50 w-56 overflow-hidden p-1.5 shadow-[var(--sombra-2)]"
                >
                  <div className="px-2.5 py-2">
                    <p className="truncate text-sm font-semibold">
                      {usuario?.nombre}
                    </p>
                    <p className="truncate text-xs text-[var(--texto-debil)]">
                      {usuario?.correo}
                    </p>
                  </div>
                  <div className="my-1 h-px bg-[var(--borde)]" />
                  <Link
                    to="/cuenta"
                    role="menuitem"
                    onClick={() => setMenu(false)}
                    className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm hover:bg-[var(--superficie-2)]"
                  >
                    <UserRound className="size-4" strokeWidth={1.75} />
                    Mi cuenta
                  </Link>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={salir}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-[var(--negativo)] hover:bg-[var(--superficie-2)]"
                  >
                    <LogOut className="size-4" strokeWidth={1.75} />
                    Cerrar sesion
                  </button>
                </div>
              </>
            )}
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
    </div>
  );
}
