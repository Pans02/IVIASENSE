import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Building2, Plus } from "lucide-react";
import type { NegocioResumen } from "@iviasense/tipos";
import { useSesion } from "../../contexto/SesionContexto";
import { Aviso, Boton, Campo } from "../../componentes/Formulario";
import { ErrorPeticion, pedir } from "../../utilidades/cliente-api";

export function ListaNegocios() {
  const { negocios, elegirNegocio, recargarNegocios } = useSesion();
  const navegar = useNavigate();

  const [abierto, setAbierto] = useState(false);
  const [nombre, setNombre] = useState("");
  const [sector, setSector] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  function abrir(id: string) {
    elegirNegocio(id);
    navegar("/panel");
  }

  async function crear(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setCargando(true);
    try {
      const nuevo = await pedir<NegocioResumen>("/negocios", {
        method: "POST",
        body: JSON.stringify({ nombre, sector: sector.trim() || undefined }),
      });
      await recargarNegocios();
      setAbierto(false);
      setNombre("");
      setSector("");
      abrir(nuevo.id);
    } catch (err) {
      setError(
        err instanceof ErrorPeticion ? err.message : "No se pudo crear el negocio",
      );
    } finally {
      setCargando(false);
    }
  }

  return (
    <section className="flex flex-col gap-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="titulo-pagina">Negocios</h1>
          <p className="sub-pagina">
            {negocios.length} registrado{negocios.length === 1 ? "" : "s"}. Elige
            uno para abrir su panel.
          </p>
        </div>
        <Boton type="button" onClick={() => setAbierto((v) => !v)}>
          <Plus className="size-4" strokeWidth={2} />
          Nuevo negocio
        </Boton>
      </div>

      {abierto && (
        <form onSubmit={crear} className="tarjeta flex flex-col gap-4 p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo
              etiqueta="Nombre del negocio"
              required
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
            />
            <Campo
              etiqueta="Sector — opcional"
              value={sector}
              onChange={(e) => setSector(e.target.value)}
            />
          </div>
          <Aviso texto={error} />
          <div className="flex gap-2">
            <Boton type="submit" cargando={cargando}>
              Crear negocio
            </Boton>
            <Boton
              type="button"
              variante="fantasma"
              onClick={() => setAbierto(false)}
            >
              Cancelar
            </Boton>
          </div>
        </form>
      )}

      {negocios.length === 0 ? (
        <div className="tarjeta-guia flex flex-col items-center gap-2 px-6 py-14 text-center">
          <Building2
            className="size-6 text-[var(--texto-debil)]"
            strokeWidth={1.5}
          />
          <p className="text-[0.9rem] text-[var(--texto-tenue)]">
            Todavia no tienes ningun negocio.
          </p>
          <p className="eyebrow">Crea el primero con el boton de arriba</p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {negocios.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => abrir(n.id)}
              className="group tarjeta flex flex-col gap-3 p-4 text-left transition-colors hover:border-[var(--borde-fuerte)] hover:bg-[var(--superficie-2)]"
            >
              <div className="flex items-center justify-between">
                <Building2
                  className="size-4 text-[var(--texto-debil)]"
                  strokeWidth={1.75}
                />
                <ArrowRight
                  className="size-4 text-[var(--texto-debil)] transition-colors group-hover:text-[var(--acento)]"
                  strokeWidth={1.75}
                />
              </div>
              <div>
                <h3 className="text-[0.95rem] font-semibold">{n.nombre}</h3>
                <p className="eyebrow mt-1">{n.sector ?? "Sin sector"}</p>
              </div>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
