import { Route, Routes } from "react-router-dom";
import { Inicio } from "../paginas/Inicio";
import { IniciarSesion } from "../paginas/acceso/IniciarSesion";
import { Registro } from "../paginas/acceso/Registro";
import { ListaNegocios } from "../paginas/negocios/ListaNegocios";
import { Panel } from "../paginas/panel/Panel";
import { Asistente } from "../paginas/asistente/Asistente";
import { Cuenta } from "../paginas/cuenta/Cuenta";
import { Privacidad } from "../paginas/privacidad/Privacidad";
import { RutaProtegida } from "../componentes/RutaProtegida";
import { Disposicion } from "../componentes/Disposicion";

export function App() {
  return (
    <Routes>
      {/* Publicas */}
      <Route path="/" element={<Inicio />} />
      <Route path="/acceso" element={<IniciarSesion />} />
      <Route path="/acceso/registro" element={<Registro />} />
      <Route path="/privacidad" element={<Privacidad />} />

      {/* Privadas: exigen sesion y comparten el marco con barra superior */}
      <Route element={<RutaProtegida />}>
        <Route element={<Disposicion />}>
          <Route path="/negocios" element={<ListaNegocios />} />
          <Route path="/panel" element={<Panel />} />
          <Route path="/asistente" element={<Asistente />} />
          <Route path="/cuenta" element={<Cuenta />} />
        </Route>
      </Route>
    </Routes>
  );
}
