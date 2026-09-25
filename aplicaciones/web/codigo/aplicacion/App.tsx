import { Route, Routes } from "react-router-dom";
import { Inicio } from "../paginas/Inicio";
import { IniciarSesion } from "../paginas/acceso/IniciarSesion";
import { Registro } from "../paginas/acceso/Registro";
import { ListaNegocios } from "../paginas/negocios/ListaNegocios";
import { ConfigNegocio } from "../paginas/negocios/ConfigNegocio";
import { ArchivosNegocio } from "../paginas/negocios/ArchivosNegocio";
import { Panel } from "../paginas/panel/Panel";
import { Importar } from "../paginas/importar/Importar";
import { ResultadoImportacion } from "../paginas/importar/ResultadoImportacion";
import { Asistente } from "../paginas/asistente/Asistente";
import { Cuenta } from "../paginas/cuenta/Cuenta";
import { Glosario } from "../paginas/glosario/Glosario";
import { Privacidad } from "../paginas/privacidad/Privacidad";
import { Terminos } from "../paginas/privacidad/Terminos";
import { RutaProtegida } from "../componentes/RutaProtegida";
import { Disposicion } from "../componentes/Disposicion";
import { CookieBanner } from "../componentes/CookieBanner";

export function App() {
  return (
    <>
      <Routes>
        {/* Publicas */}
        <Route path="/" element={<Inicio />} />
        <Route path="/acceso" element={<IniciarSesion />} />
        <Route path="/acceso/registro" element={<Registro />} />
        <Route path="/privacidad" element={<Privacidad />} />
        <Route path="/terminos" element={<Terminos />} />

        {/* Privadas: exigen sesion y comparten el marco con barra superior */}
        <Route element={<RutaProtegida />}>
          <Route element={<Disposicion />}>
            <Route path="/negocios" element={<ListaNegocios />} />
            <Route path="/negocios/:idNegocio" element={<ConfigNegocio />} />
            <Route path="/negocios/:idNegocio/archivos" element={<ArchivosNegocio />} />
            <Route path="/panel" element={<Panel />} />
            <Route path="/importar" element={<Importar />} />
            <Route
              path="/negocios/:idNegocio/importaciones/:id"
              element={<ResultadoImportacion />}
            />
            <Route path="/asistente" element={<Asistente />} />
            <Route path="/cuenta" element={<Cuenta />} />
            <Route path="/glosario" element={<Glosario />} />
          </Route>
        </Route>
      </Routes>
      <CookieBanner />
    </>
  );
}
