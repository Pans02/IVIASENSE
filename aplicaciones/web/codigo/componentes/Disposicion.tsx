// Marco comun de la zona privada: barra superior con el selector de negocio,
// enlaces de navegacion y el boton de cerrar sesion.

import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { BarChart3, Building2, LogOut, Users } from "lucide-react";
import { useSesion } from "../contexto/SesionContexto";

export function Disposicion() {
  const { usuario, negocios, negocioActivo, elegirNegocio, cerrarSesion } =
    useSesion();
  const navegar = useNavigate();

  async function salir() {
    await cerrarSesion();
    navegar("/acceso", { replace: true });
  }

  const enlace =
    "inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors";
  const activo = "bg-marca-500 text-white";
  const inactivo = "hover:bg-[var(--fondo)]";

  return (
    <div className="min-h-screen">
      <header className="border-b border-[var(--borde)] bg-[var(--superficie)]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-6 py-3">
          <span className="text-lg font-bold text-marca-500">IVIASENSE</span>

          {negocios.length > 0 && (
            <label className="flex items-center gap-2 text-sm">
              <Building2 className="size-4 opacity-60" />
              <select
                value={negocioActivo?.id ?? ""}
                onChange={(e) => elegirNegocio(e.target.value)}
                className="rounded-lg border border-[var(--borde)] bg-[var(--fondo)] px-2 py-1.5 text-sm"
              >
                {negocios.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.nombre}
                  </option>
                ))}
              </select>
            </label>
          )}

          <nav className="flex items-center gap-1">
            <NavLink
              to="/panel"
              className={({ isActive }) =>
                `${enlace} ${isActive ? activo : inactivo}`
              }
            >
              <BarChart3 className="size-4" />
              Panel
            </NavLink>
            <NavLink
              to="/negocios"
              className={({ isActive }) =>
                `${enlace} ${isActive ? activo : inactivo}`
              }
            >
              <Building2 className="size-4" />
              Negocios
            </NavLink>
            {negocioActivo && (
              <NavLink
                to={`/negocios/${negocioActivo.id}/usuarios`}
                className={({ isActive }) =>
                  `${enlace} ${isActive ? activo : inactivo}`
                }
              >
                <Users className="size-4" />
                Usuarios
              </NavLink>
            )}
          </nav>

          <div className="ml-auto flex items-center gap-3 text-sm">
            <span className="opacity-70">{usuario?.nombre}</span>
            <button
              type="button"
              onClick={salir}
              className="inline-flex items-center gap-2 rounded-lg border border-[var(--borde)] px-3 py-2 font-medium hover:bg-[var(--fondo)]"
            >
              <LogOut className="size-4" />
              Salir
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8">
        <Outlet />
      </main>
    </div>
  );
}
