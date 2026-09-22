import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { Inicio } from "../codigo/paginas/Inicio";
import { SesionProvider } from "../codigo/contexto/SesionContexto";
import { IdiomaProvider } from "../codigo/i18n/contexto";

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

function montar() {
  return render(
    <MemoryRouter>
      <IdiomaProvider>
        <SesionProvider>
          <Inicio />
        </SesionProvider>
      </IdiomaProvider>
    </MemoryRouter>,
  );
}

describe("Pagina de inicio", () => {
  it("muestra la marca y el titular", () => {
    montar();
    expect(screen.getAllByText("IVIASENSE").length).toBeGreaterThan(0);
    expect(
      screen.getByRole("heading", { name: /convertidos en decisiones/i }),
    ).toBeInTheDocument();
  });

  it("ofrece crear cuenta e iniciar sesion cuando no hay usuario", () => {
    montar();
    expect(
      screen.getAllByRole("link", { name: /crear cuenta/i }).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByRole("link", { name: /iniciar sesion/i }).length,
    ).toBeGreaterThan(0);
  });
});
