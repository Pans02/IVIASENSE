// Preparacion comun para las pruebas de la web.
import "@testing-library/jest-dom/vitest";
import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";

// Limpia el DOM entre pruebas (no usamos "globals", asi que hay que hacerlo aqui).
afterEach(() => cleanup());
