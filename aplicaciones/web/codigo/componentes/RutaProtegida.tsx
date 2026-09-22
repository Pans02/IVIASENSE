// Envuelve las pantallas que exigen sesion iniciada.
// Mientras se comprueba la sesion muestra un cargando; si no hay sesion,
// lleva a la pantalla de inicio de sesion recordando a donde se iba.

import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useSesion } from "../contexto/SesionContexto";
import { useT } from "../i18n/contexto";
import { Cargando } from "./Cargando";

export function RutaProtegida() {
  const { cargando, usuario } = useSesion();
  const ubicacion = useLocation();
  const t = useT();

  if (cargando) return <Cargando texto={t.comun.comprobandoSesion} />;

  if (!usuario) {
    return <Navigate to="/acceso" replace state={{ desde: ubicacion.pathname }} />;
  }

  return <Outlet />;
}
