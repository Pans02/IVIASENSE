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
import { AnimatePresence, motion } from "framer-motion";
import {
  BookOpen,
  LayoutGrid,
  LogOut,
  Sparkles,
  Store,
  UserRound,
} from "lucide-react";
import { useSesion } from "../contexto/SesionContexto";
import { useT } from "../i18n/contexto";
import { SelectorIdioma } from "./SelectorIdioma";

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
  const t = useT();

  async function salir() {
    setMenu(false);
    await cerrarSesion();
    navegar("/acceso", { replace: true });
  }

  function cambiarNegocio(id: string) {
    elegirNegocio(id);
    navegar("/panel");
  }

  const ENLACES = [
    { to: "/negocios", icono: LayoutGrid, texto: t.nav.negocios },
    { to: "/asistente", icono: Sparkles, texto: t.nav.asistente },
    { to: "/glosario", icono: BookOpen, texto: t.nav.glosario },
  ];

  // Selector del negocio activo: en la barra desde tablet, y en una franja
  // propia bajo la barra en celular, para que no tape los botones.
  const selectorNegocio = (clase: string) =>
    negocioActivo && (
      <span
        className={`flex min-w-0 items-center gap-1.5 rounded-lg px-1 text-[0.78rem] ${clase}`}
        style={{ color: "var(--nav-tenue)" }}
      >
        <Store className="size-3.5 shrink-0" strokeWidth={1.75} />
        {negocios.length > 1 ? (
          <select
            aria-label={t.nav.cambiarNegocio}
            value={negocioActivo.id}
            onChange={(e) => cambiarNegocio(e.target.value)}
            className="select-oscuro w-full min-w-0 sm:w-auto sm:max-w-[11rem]"
          >
            {negocios.map((n) => (
              <option key={n.id} value={n.id}>
                {n.nombre}
              </option>
            ))}
          </select>
        ) : (
          <span
            className="truncate font-medium"
            style={{ color: "var(--nav-texto)" }}
          >
            {negocioActivo.nombre}
          </span>
        )}
      </span>
    );

  return (
    <div className="min-h-screen">
      <header className="barra-nav sticky top-0 z-30">
        <div className="mx-auto flex h-14 max-w-[1600px] items-center gap-2 px-3 sm:gap-4 sm:px-6 2xl:px-10">
          <Link
            to={negocioActivo ? "/panel" : "/negocios"}
            className="marca text-[var(--nav-texto)]"
          >
            <span className="marca-glifo" aria-hidden="true" />
            <span className="hidden md:inline">IVIASENSE</span>
          </Link>

          {selectorNegocio("hidden sm:flex")}

          <nav className="ml-auto flex items-center gap-0.5 sm:gap-1">
            {ENLACES.map((e) => (
              <NavLink
                key={e.to}
                to={e.to}
                title={e.texto}
                aria-label={e.texto}
                className={({ isActive }) =>
                  `nav-enlace ${isActive ? "activo" : ""}`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.span
                        layoutId="pastilla-nav"
                        className="absolute inset-0 rounded-lg"
                        style={{ background: "var(--nav-acento)" }}
                        transition={{
                          type: "spring",
                          stiffness: 420,
                          damping: 34,
                        }}
                      />
                    )}
                    <span className="relative z-10 inline-flex items-center gap-1.5">
                      <e.icono className="size-4" strokeWidth={1.75} />
                      <span className="hidden lg:inline">{e.texto}</span>
                    </span>
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          <SelectorIdioma oscuro />

          <div className="relative">
            <button
              type="button"
              onClick={() => setMenu((v) => !v)}
              className="avatar shrink-0"
              aria-label={t.nav.miCuenta}
              aria-haspopup="menu"
              aria-expanded={menu}
              title={usuario?.nombre}
            >
              {usuario ? iniciales(usuario.nombre) : "--"}
            </button>

            <AnimatePresence>
              {menu && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setMenu(false)}
                  />
                  <motion.div
                    role="menu"
                    initial={{ opacity: 0, scale: 0.95, y: -6 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: -6 }}
                    transition={{ duration: 0.15, ease: "easeOut" }}
                    className="tarjeta absolute right-0 top-11 z-50 w-56 origin-top-right overflow-hidden p-1.5 shadow-[var(--sombra-2)]"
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
                      className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors hover:bg-[var(--superficie-2)]"
                    >
                      <UserRound className="size-4" strokeWidth={1.75} />
                      {t.nav.miCuenta}
                    </Link>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={salir}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-[var(--negativo)] transition-colors hover:bg-[var(--superficie-2)]"
                    >
                      <LogOut className="size-4" strokeWidth={1.75} />
                      {t.nav.cerrarSesion}
                    </button>
                  </motion.div>
                </>
              )}
            </AnimatePresence>
          </div>
        </div>
        {negocioActivo && (
          <div className="border-t border-[var(--nav-borde)] px-3 py-1.5 sm:hidden">
            {selectorNegocio("flex")}
          </div>
        )}
      </header>

      <motion.main
        key={ubicacion.pathname}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: "easeOut" }}
        className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6 sm:py-9 2xl:px-10"
      >
        <Outlet />
      </motion.main>
    </div>
  );
}
