import { Route, Routes } from "react-router-dom";
import { Inicio } from "../paginas/Inicio";

// Por ahora solo hay una pantalla. En la Semana 4 del Mes 1 se anaden
// inicio de sesion, lista de negocios y el panel.
export function App() {
  return (
    <Routes>
      <Route path="/" element={<Inicio />} />
    </Routes>
  );
}
