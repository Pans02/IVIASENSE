import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { App } from "./aplicacion/App";
import "./estilos/global.css";

const contenedor = document.getElementById("raiz");
if (!contenedor) throw new Error("No se encontro el elemento #raiz");

createRoot(contenedor).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
