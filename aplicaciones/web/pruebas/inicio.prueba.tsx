import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { Inicio } from "../codigo/paginas/Inicio";
import { SesionProvider } from "../codigo/contexto/SesionContexto";

// Se simula fetch para que la prueba no dependa del servidor.
vi.stubGlobal(
  "fetch",
  vi.fn(() =>
    Promise.resolve({
      ok: false,
      status: 401,
      json: () => Promise.resolve({}),
    } as Response),
  ),
);

describe("Pagina de inicio", () => {
  it("muestra el nombre de la plataforma", () => {
    render(
      <MemoryRouter>
        <SesionProvider>
          <Inicio />
        </SesionProvider>
      </MemoryRouter>,
    );
    expect(
      screen.getByRole("heading", { name: "IVIASENSE" }),
    ).toBeInTheDocument();
  });

  it("ofrece iniciar sesion cuando no hay usuario", () => {
    render(
      <MemoryRouter>
        <SesionProvider>
          <Inicio />
        </SesionProvider>
      </MemoryRouter>,
    );
    expect(
      screen.getByRole("link", { name: /iniciar sesion/i }),
    ).toBeInTheDocument();
  });
});
