// Formulario de negocio reutilizable (crear y editar). Solo el nombre es
// obligatorio; el resto ayuda al analisis y a las predicciones.

import { useState } from "react";
import type { DatosNegocio, NegocioResumen } from "@iviasense/tipos";
import { Aviso, Boton, Campo, Selector } from "./Formulario";
import {
  COMUNAS_POR_REGION,
  MONEDAS,
  REGIONES_CHILE,
  RUBROS_NEGOCIO,
  SECTORES_NEGOCIO,
  TAMANOS_NEGOCIO,
} from "../utilidades/chile";
import { useT } from "../i18n/contexto";

const OTRO_RUBRO = "Otro";

function esRegionValida(v: string): v is (typeof REGIONES_CHILE)[number] {
  return (REGIONES_CHILE as readonly string[]).includes(v);
}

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
  const [rubroLibre, setRubroLibre] = useState(() => {
    const areaInicial = inicial?.area ?? "";
    return areaInicial !== "" && !(RUBROS_NEGOCIO as readonly string[]).includes(areaInicial);
  });
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const anioActual = new Date().getFullYear();

  const set = (k: keyof Campos) => (v: string) =>
    setF((p) => ({ ...p, [k]: v }));

  const comunasDisponibles: string[] = esRegionValida(f.region)
    ? COMUNAS_POR_REGION[f.region]
    : [];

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
        <Selector
          etiqueta={t.negocios.campoSector}
          value={f.sector}
          onChange={(e) => set("sector")(e.target.value)}
        >
          <option value="">{t.negocios.sinEspecificar}</option>
          {SECTORES_NEGOCIO.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </Selector>
        <div className="flex flex-col gap-2">
          <Selector
            etiqueta={t.negocios.campoRubro}
            value={rubroLibre ? OTRO_RUBRO : f.area}
            onChange={(e) => {
              const v = e.target.value;
              if (v === OTRO_RUBRO) {
                setRubroLibre(true);
                set("area")("");
              } else {
                setRubroLibre(false);
                set("area")(v);
              }
            }}
          >
            <option value="">{t.negocios.sinEspecificar}</option>
            {RUBROS_NEGOCIO.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </Selector>
          {rubroLibre && (
            <Campo
              etiqueta={t.negocios.campoRubroLibre}
              placeholder={t.negocios.campoRubroEj}
              value={f.area}
              onChange={(e) => set("area")(e.target.value)}
            />
          )}
        </div>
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
          onChange={(e) => {
            set("region")(e.target.value);
            set("comuna")("");
          }}
        >
          <option value="">{t.negocios.sinEspecificar}</option>
          {REGIONES_CHILE.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </Selector>
        <Selector
          etiqueta={t.negocios.campoComuna}
          value={f.comuna}
          onChange={(e) => set("comuna")(e.target.value)}
          disabled={comunasDisponibles.length === 0}
        >
          <option value="">
            {comunasDisponibles.length === 0
              ? t.negocios.eligeRegionPrimero
              : t.negocios.sinEspecificar}
          </option>
          {comunasDisponibles.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </Selector>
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
