import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Building2, Plus, Store } from "lucide-react";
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
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="titulo-pagina">Negocios</h1>
          <p className="sub-pagina">
            {negocios.length === 0
              ? "Registra tu primer negocio para empezar."
              : "Abre uno para ver su resumen."}
          </p>
        </div>
        {negocios.length > 0 && (
          <Boton type="button" onClick={() => setAbierto((v) => !v)}>
            <Plus className="size-4" strokeWidth={2} />
            Nuevo negocio
          </Boton>
        )}
      </div>

      {abierto && (
        <form onSubmit={crear} className="tarjeta flex flex-col gap-4 p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo
              etiqueta="Nombre del negocio"
              placeholder="Cafeteria Central"
              required
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
            />
            <Campo
              etiqueta="Sector (opcional)"
              placeholder="Comercio, servicios..."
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

      {negocios.length === 0 && !abierto ? (
        <div className="tarjeta-guia flex flex-col items-center gap-4 px-6 py-14 text-center">
          <span className="insignia">
            <Store className="size-5" strokeWidth={1.75} />
          </span>
          <p className="max-w-[38ch] text-[0.95rem] text-[var(--texto-tenue)]">
            Un negocio agrupa los datos de una tienda o local. Puedes tener
            varios; cada uno lleva su propio historial.
          </p>
          <Boton type="button" onClick={() => setAbierto(true)}>
            <Plus className="size-4" strokeWidth={2} />
            Crear negocio
          </Boton>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {negocios.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => abrir(n.id)}
              className="group tarjeta flex items-center gap-4 p-4 text-left transition-all hover:-translate-y-0.5 hover:shadow-[var(--sombra-2)]"
            >
              <span className="insignia">
                <Building2 className="size-5" strokeWidth={1.75} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{n.nombre}</span>
                <span className="block truncate text-[0.82rem] text-[var(--texto-debil)]">
                  {n.sector ?? "Sin sector"}
                </span>
              </span>
              <ArrowRight
                className="size-4 shrink-0 text-[var(--texto-debil)] transition-colors group-hover:text-[var(--acento)]"
                strokeWidth={1.75}
              />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
