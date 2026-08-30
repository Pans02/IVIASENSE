import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Building2, Plus, Store } from "lucide-react";
import type { DatosNegocio, NegocioResumen } from "@iviasense/tipos";
import { useSesion } from "../../contexto/SesionContexto";
import { Aviso, Boton, Campo, Selector } from "../../componentes/Formulario";
import { ErrorPeticion, pedir } from "../../utilidades/cliente-api";
import {
  MONEDAS,
  REGIONES_CHILE,
  TAMANOS_NEGOCIO,
} from "../../utilidades/chile";

const VACIO = {
  nombre: "",
  sector: "",
  area: "",
  tamano: "",
  region: "",
  comuna: "",
  anioInicio: "",
  moneda: "CLP",
  descripcion: "",
};

export function ListaNegocios() {
  const { negocios, elegirNegocio, recargarNegocios } = useSesion();
  const navegar = useNavigate();

  const [abierto, setAbierto] = useState(false);
  const [f, setF] = useState({ ...VACIO });
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  const set = (k: keyof typeof VACIO) => (v: string) =>
    setF((prev) => ({ ...prev, [k]: v }));

  function abrir(id: string) {
    elegirNegocio(id);
    navegar("/panel");
  }

  async function crear(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setCargando(true);

    const cuerpo: DatosNegocio = { nombre: f.nombre.trim() };
    if (f.sector.trim()) cuerpo.sector = f.sector.trim();
    if (f.area.trim()) cuerpo.area = f.area.trim();
    if (f.tamano) cuerpo.tamano = f.tamano;
    if (f.region) cuerpo.region = f.region;
    if (f.comuna.trim()) cuerpo.comuna = f.comuna.trim();
    if (f.anioInicio) cuerpo.anioInicio = Number(f.anioInicio);
    if (f.moneda) cuerpo.moneda = f.moneda;
    if (f.descripcion.trim()) cuerpo.descripcion = f.descripcion.trim();

    try {
      const nuevo = await pedir<NegocioResumen>("/negocios", {
        method: "POST",
        body: JSON.stringify(cuerpo),
      });
      await recargarNegocios();
      setAbierto(false);
      setF({ ...VACIO });
      abrir(nuevo.id);
    } catch (err) {
      setError(
        err instanceof ErrorPeticion ? err.message : "No se pudo crear el negocio",
      );
    } finally {
      setCargando(false);
    }
  }

  const anioActual = new Date().getFullYear();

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
          <p className="text-[0.85rem] text-[var(--texto-tenue)]">
            Solo el nombre es obligatorio. El resto ayuda al asistente a comparar
            y predecir mejor; puedes completarlo despues.
          </p>

          <Campo
            etiqueta="Nombre del negocio"
            placeholder="Cafeteria Central"
            required
            value={f.nombre}
            onChange={(e) => set("nombre")(e.target.value)}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <Campo
              etiqueta="Sector"
              placeholder="Comercio, servicios, manufactura..."
              value={f.sector}
              onChange={(e) => set("sector")(e.target.value)}
            />
            <Campo
              etiqueta="Rubro o actividad"
              placeholder="Cafeteria, ferreteria, peluqueria..."
              value={f.area}
              onChange={(e) => set("area")(e.target.value)}
            />
            <Selector
              etiqueta="Tamano"
              value={f.tamano}
              onChange={(e) => set("tamano")(e.target.value)}
            >
              <option value="">Sin especificar</option>
              {TAMANOS_NEGOCIO.map((t) => (
                <option key={t.valor} value={t.valor}>
                  {t.texto}
                </option>
              ))}
            </Selector>
            <Campo
              etiqueta="Ano de inicio"
              type="number"
              min={1900}
              max={anioActual}
              placeholder={String(anioActual)}
              value={f.anioInicio}
              onChange={(e) => set("anioInicio")(e.target.value)}
            />
            <Selector
              etiqueta="Region"
              value={f.region}
              onChange={(e) => set("region")(e.target.value)}
            >
              <option value="">Sin especificar</option>
              {REGIONES_CHILE.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </Selector>
            <Campo
              etiqueta="Comuna"
              placeholder="Providencia, Concepcion..."
              value={f.comuna}
              onChange={(e) => set("comuna")(e.target.value)}
            />
            <Selector
              etiqueta="Moneda"
              value={f.moneda}
              onChange={(e) => set("moneda")(e.target.value)}
            >
              {MONEDAS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </Selector>
          </div>

          <Campo
            etiqueta="Descripcion (opcional)"
            placeholder="Que vende, a quien, algo que lo distinga..."
            value={f.descripcion}
            onChange={(e) => set("descripcion")(e.target.value)}
          />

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
                  {[n.area ?? n.sector, n.comuna ?? n.region]
                    .filter(Boolean)
                    .join(" · ") || "Sin datos aun"}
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
