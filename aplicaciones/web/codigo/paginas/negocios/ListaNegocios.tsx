import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Building2, Plus } from "lucide-react";
import type { NegocioConRol } from "@iviasense/tipos";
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
      const nuevo = await pedir<NegocioConRol>("/negocios", {
        method: "POST",
        body: JSON.stringify({
          nombre,
          sector: sector.trim() || undefined,
        }),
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
    <section className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Tus negocios</h1>
          <p className="text-sm opacity-70">
            Elige uno para ver su panel o crea uno nuevo.
          </p>
        </div>
        <Boton type="button" onClick={() => setAbierto((v) => !v)}>
          <Plus className="size-4" />
          Nuevo negocio
        </Boton>
      </div>

      {abierto && (
        <form
          onSubmit={crear}
          className="space-y-4 rounded-[var(--radius-tarjeta)] border border-[var(--borde)] bg-[var(--superficie)] p-5"
        >
          <Campo
            etiqueta="Nombre del negocio"
            required
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
          />
          <Campo
            etiqueta="Sector (opcional)"
            value={sector}
            onChange={(e) => setSector(e.target.value)}
          />
          <Aviso texto={error} />
          <div className="flex gap-2">
            <Boton type="submit" cargando={cargando}>
              Crear
            </Boton>
            <Boton
              type="button"
              variante="secundario"
              onClick={() => setAbierto(false)}
            >
              Cancelar
            </Boton>
          </div>
        </form>
      )}

      {negocios.length === 0 ? (
        <div className="rounded-[var(--radius-tarjeta)] border border-dashed border-[var(--borde)] p-10 text-center opacity-70">
          <Building2 className="mx-auto size-8 text-marca-500" />
          <p className="mt-3">Todavia no tienes ningun negocio.</p>
          <p className="text-sm">Crea el primero con el boton de arriba.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {negocios.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => abrir(n.id)}
              className="rounded-[var(--radius-tarjeta)] border border-[var(--borde)] bg-[var(--superficie)] p-5 text-left shadow-sm transition-shadow hover:shadow-md"
            >
              <Building2 className="size-6 text-marca-500" />
              <h3 className="mt-3 font-semibold">{n.nombre}</h3>
              <p className="text-sm opacity-60">{n.sector ?? "Sin sector"}</p>
              <span className="mt-3 inline-block rounded-full bg-[var(--fondo)] px-2 py-0.5 text-xs">
                {n.rolEnNegocio === "administrador"
                  ? "Administrador"
                  : "Consulta"}
              </span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
