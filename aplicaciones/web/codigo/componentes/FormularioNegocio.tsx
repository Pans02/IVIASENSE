// Formulario de negocio reutilizable (crear y editar). Solo el nombre es
// obligatorio; el resto ayuda al analisis y a las predicciones.

import { useState } from "react";
import type { DatosNegocio, NegocioResumen } from "@iviasense/tipos";
import { Aviso, Boton, Campo, Selector } from "./Formulario";
import { MONEDAS, REGIONES_CHILE, TAMANOS_NEGOCIO } from "../utilidades/chile";

type Campos = {
  nombre: string;
  sector: string;
  area: string;
  tamano: string;
  region: string;
  comuna: string;
  anioInicio: string;
  moneda: string;
  descripcion: string;
};

function desde(n?: NegocioResumen | null): Campos {
  return {
    nombre: n?.nombre ?? "",
    sector: n?.sector ?? "",
    area: n?.area ?? "",
    tamano: n?.tamano ?? "",
    region: n?.region ?? "",
    comuna: n?.comuna ?? "",
    anioInicio: n?.anioInicio ? String(n.anioInicio) : "",
    moneda: n?.moneda ?? "CLP",
    descripcion: n?.descripcion ?? "",
  };
}

export function FormularioNegocio({
  inicial,
  textoBoton = "Guardar",
  onGuardar,
  onCancelar,
}: {
  inicial?: NegocioResumen | null;
  textoBoton?: string;
  onGuardar: (datos: DatosNegocio) => Promise<void>;
  onCancelar?: () => void;
}) {
  const [f, setF] = useState<Campos>(desde(inicial));
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const anioActual = new Date().getFullYear();

  const set = (k: keyof Campos) => (v: string) =>
    setF((p) => ({ ...p, [k]: v }));

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setCargando(true);

    const datos: DatosNegocio = { nombre: f.nombre.trim() };
    if (f.sector.trim()) datos.sector = f.sector.trim();
    if (f.area.trim()) datos.area = f.area.trim();
    if (f.tamano) datos.tamano = f.tamano;
    if (f.region) datos.region = f.region;
    if (f.comuna.trim()) datos.comuna = f.comuna.trim();
    if (f.anioInicio) datos.anioInicio = Number(f.anioInicio);
    if (f.moneda) datos.moneda = f.moneda;
    if (f.descripcion.trim()) datos.descripcion = f.descripcion.trim();

    try {
      await onGuardar(datos);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar");
    } finally {
      setCargando(false);
    }
  }

  return (
    <form onSubmit={enviar} className="flex flex-col gap-4">
      <p className="text-[0.85rem] text-[var(--texto-tenue)]">
        Solo el nombre es obligatorio. El resto ayuda al asistente a comparar y
        predecir mejor; puedes completarlo cuando quieras.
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
          {textoBoton}
        </Boton>
        {onCancelar && (
          <Boton type="button" variante="fantasma" onClick={onCancelar}>
            Cancelar
          </Boton>
        )}
      </div>
    </form>
  );
}
