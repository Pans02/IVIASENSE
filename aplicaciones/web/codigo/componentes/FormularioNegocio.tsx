// Formulario de negocio reutilizable (crear y editar). Solo el nombre es
// obligatorio; el resto ayuda al analisis y a las predicciones.

import { useState } from "react";
import type { DatosNegocio, NegocioResumen } from "@iviasense/tipos";
import { Aviso, Boton, Campo, Selector } from "./Formulario";
import { MONEDAS, REGIONES_CHILE, TAMANOS_NEGOCIO } from "../utilidades/chile";
import { useT } from "../i18n/contexto";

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
  textoBoton,
  onGuardar,
  onCancelar,
}: {
  inicial?: NegocioResumen | null;
  textoBoton: string;
  onGuardar: (datos: DatosNegocio) => Promise<void>;
  onCancelar?: () => void;
}) {
  const t = useT();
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
      setError(err instanceof Error ? err.message : t.comun.errorGenerico);
    } finally {
      setCargando(false);
    }
  }

  return (
    <form onSubmit={enviar} className="flex flex-col gap-4">
      <p className="text-[0.85rem] text-[var(--texto-tenue)]">
        {t.negocios.formularioAyuda}
      </p>

      <Campo
        etiqueta={t.negocios.campoNombreNegocio}
        placeholder={t.negocios.campoNombreNegocioEj}
        required
        value={f.nombre}
        onChange={(e) => set("nombre")(e.target.value)}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <Campo
          etiqueta={t.negocios.campoSector}
          placeholder={t.negocios.campoSectorEj}
          value={f.sector}
          onChange={(e) => set("sector")(e.target.value)}
        />
        <Campo
          etiqueta={t.negocios.campoRubro}
          placeholder={t.negocios.campoRubroEj}
          value={f.area}
          onChange={(e) => set("area")(e.target.value)}
        />
        <Selector
          etiqueta={t.negocios.campoTamano}
          value={f.tamano}
          onChange={(e) => set("tamano")(e.target.value)}
        >
          <option value="">{t.negocios.sinEspecificar}</option>
          {TAMANOS_NEGOCIO.map((opcion) => (
            <option key={opcion.valor} value={opcion.valor}>
              {t.negocios.tamanos[opcion.valor]}
            </option>
          ))}
        </Selector>
        <Campo
          etiqueta={t.negocios.campoAnioInicio}
          type="number"
          min={1900}
          max={anioActual}
          placeholder={String(anioActual)}
          value={f.anioInicio}
          onChange={(e) => set("anioInicio")(e.target.value)}
        />
        <Selector
          etiqueta={t.negocios.campoRegion}
          value={f.region}
          onChange={(e) => set("region")(e.target.value)}
        >
          <option value="">{t.negocios.sinEspecificar}</option>
          {REGIONES_CHILE.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </Selector>
        <Campo
          etiqueta={t.negocios.campoComuna}
          placeholder={t.negocios.campoComunaEj}
          value={f.comuna}
          onChange={(e) => set("comuna")(e.target.value)}
        />
        <Selector
          etiqueta={t.negocios.campoMoneda}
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
        etiqueta={t.negocios.campoDescripcion}
        placeholder={t.negocios.campoDescripcionEj}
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
            {t.comun.cancelar}
          </Boton>
        )}
      </div>
    </form>
  );
}
