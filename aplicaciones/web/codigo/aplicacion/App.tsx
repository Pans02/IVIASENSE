import { Route, Routes } from "react-router-dom";
import { Inicio } from "../paginas/Inicio";
import { IniciarSesion } from "../paginas/acceso/IniciarSesion";
import { Registro } from "../paginas/acceso/Registro";
import { ListaNegocios } from "../paginas/negocios/ListaNegocios";
import { UsuariosNegocio } from "../paginas/negocios/UsuariosNegocio";
import { Panel } from "../paginas/panel/Panel";
import { RutaProtegida } from "../componentes/RutaProtegida";
import { Disposicion } from "../componentes/Disposicion";

export function App() {
  return (
    <Routes>
      {/* Publicas */}
      <Route path="/" element={<Inicio />} />
      <Route path="/acceso" element={<IniciarSesion />} />
      <Route path="/acceso/registro" element={<Registro />} />

      {/* Privadas: exigen sesion y comparten el marco con barra superior */}
      <Route element={<RutaProtegida />}>
        <Route element={<Disposicion />}>
          <Route path="/negocios" element={<ListaNegocios />} />
          <Route
            path="/negocios/:idNegocio/usuarios"
            element={<UsuariosNegocio />}
          />
          <Route path="/panel" element={<Panel />} />
        </Route>
      </Route>
    </Routes>
  );
}
