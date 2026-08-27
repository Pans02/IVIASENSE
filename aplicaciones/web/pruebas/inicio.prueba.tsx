import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { Inicio } from "../codigo/paginas/Inicio";

// Se simula fetch para que la prueba no dependa del servidor.
vi.stubGlobal(
  "fetch",
  vi.fn(() =>
    Promise.resolve({ ok: true, json: () => Promise.resolve({}) } as Response),
  ),
);

describe("Pagina de inicio", () => {
  it("muestra el nombre de la plataforma", () => {
    render(
      <MemoryRouter>
        <Inicio />
      </MemoryRouter>,
    );
    expect(screen.getByRole("heading", { name: "IVIASENSE" })).toBeInTheDocument();
  });
});
