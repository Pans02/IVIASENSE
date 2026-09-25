import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart as GraficoTorta,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowRight,
  ChevronDown,
  FileSpreadsheet,
  Info,
  Lightbulb,
  PackageX,
  PieChart as PieChartIcono,
  Settings2,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Trophy,
  Upload,
} from "lucide-react";
import type {
  Concentracion,
  Hallazgo,
  ImportacionResumen,
  ProductoEstancado,
  ProductoIndicador,
  PuntoTendencia,
  PuntoTendenciaSemanal,
  ResumenIndicadores,
  VentasPorDiaSemana,
  VentasPorMedioPago,
  VentasPorSucursal,
} from "@iviasense/tipos";
import { useSesion } from "../../contexto/SesionContexto";
import { useT } from "../../i18n/contexto";
import { pedir } from "../../utilidades/cliente-api";
import { AyudaGrafico } from "../../componentes/AyudaGrafico";
import {
  fechaHaceDias,
  formatoCompacto,
  formatoMoneda,
  formatoPorcentaje,
  nombreSemana,
  inicioDeAno,
  nombreMes,
} from "../../utilidades/formato";
import {
  calcularTendenciaProductos,
  estancadosSinDuplicar,
  proyectarProximoMes,
} from "../../utilidades/predicciones";

type Preset = "30" | "90" | "ano" | "todo";

const DIAS_ESTANCADO = 30;

// Lunes a domingo, en el orden en que se muestran (Postgres EXTRACT(DOW):
// 0=domingo..6=sabado, por eso domingo va al final aqui).
const ORDEN_SEMANA = [1, 2, 3, 4, 5, 6, 0];

const COLORES_CATEGORICOS = [
  "var(--grafico-1)",
  "var(--grafico-2)",
  "var(--grafico-3)",
  "var(--grafico-4)",
  "var(--grafico-5)",
];

function rangoDePreset(preset: Preset): { desde?: string; hasta?: string } {
  if (preset === "30") return { desde: fechaHaceDias(30) };
  if (preset === "90") return { desde: fechaHaceDias(90) };
  if (preset === "ano") return { desde: inicioDeAno() };
  return {};
}

/** El mismo numero de dias, justo antes del rango actual (para comparar). */
function rangoAnterior(rango: { desde?: string; hasta?: string }): { desde: string; hasta: string } | null {
  if (!rango.desde) return null; // "todo" no tiene un "periodo anterior" claro
  const desde = new Date(`${rango.desde}T00:00:00`);
  const hasta = rango.hasta ? new Date(`${rango.hasta}T00:00:00`) : new Date();
  const dias = Math.max(1, Math.round((hasta.getTime() - desde.getTime()) / 86_400_000));

  const nuevoHasta = new Date(desde);
  nuevoHasta.setDate(nuevoHasta.getDate() - 1);
  const nuevoDesde = new Date(nuevoHasta);
  nuevoDesde.setDate(nuevoDesde.getDate() - dias);

  return {
    desde: nuevoDesde.toISOString().slice(0, 10),
    hasta: nuevoHasta.toISOString().slice(0, 10),
  };
}

/** Variacion porcentual de "actual" contra "anterior"; null si no se puede comparar. */
function variacion(actual: number, anterior: number): number | null {
  if (anterior === 0) return null;
  return ((actual - anterior) / Math.abs(anterior)) * 100;
}

// El periodo anterior solo cuenta como base de comparacion valida si tiene
// un volumen razonable de ventas: un puñado de ventas sueltas (el arranque
// de un negocio, o el borde de los datos cargados) frente a miles de ventas
// actuales da variaciones de miles de %, que no informan nada — solo hacen
// ruido y parecen un error de la pantalla, no un dato real.
const MINIMO_VENTAS_PARA_COMPARAR = 5;
const PROPORCION_MINIMA_PARA_COMPARAR = 0.1; // al menos 10% del volumen actual

/** Pastilla de variacion junto a un KPI, comparado con el periodo anterior. */
function Delta({
  actual,
  anterior,
  ventasActual,
  ventasAnterior,
}: {
  actual: number;
  anterior?: number | null;
  ventasActual: number;
  ventasAnterior?: number | null;
}) {
  const t = useT();
  if (anterior == null) return null;
  const va = ventasAnterior ?? 0;
  if (va < MINIMO_VENTAS_PARA_COMPARAR) return null;
  if (va < ventasActual * PROPORCION_MINIMA_PARA_COMPARAR) return null;
  const v = variacion(actual, anterior);
  if (v === null) return null;
  const positivo = v >= 0;
  const Icono = positivo ? TrendingUp : TrendingDown;
  return (
    <span
      title={t.panel.vsPeriodoAnterior}
      className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[0.72rem] font-semibold ${
        positivo
          ? "bg-[color-mix(in_srgb,var(--positivo)_12%,transparent)] text-[var(--positivo)]"
          : "bg-[color-mix(in_srgb,var(--negativo)_12%,transparent)] text-[var(--negativo)]"
      }`}
    >
      <Icono className="size-3" strokeWidth={2.5} />
      {Math.abs(v).toFixed(0)}%
    </span>
  );
}

function TarjetasHallazgos({
  items,
}: {
  items: readonly { titulo: string; texto: string }[];
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {items.map((h) => (
        <div key={h.titulo} className="tarjeta p-4">
          <div className="flex items-center gap-2">
            <Sparkles
              className="size-4 text-[var(--acento)]"
              strokeWidth={1.75}
            />
            <span className="font-semibold">{h.titulo}</span>
          </div>
          <p className="mt-1.5 text-[0.9rem] text-[var(--texto-tenue)]">
            {h.texto}
          </p>
        </div>
      ))}
    </div>
  );
}

/** Hallazgos reales, generados por el generador automatico (Semana 11):
 * se disparo solo al procesar un archivo, nadie le pregunto nada. Vive en
 * el panel (Semana 17): es "la respuesta en concreto", no algo que haya que
 * ir a buscar a otra pestana. */
function HallazgosReales({ idNegocio }: { idNegocio: string }) {
  const t = useT();
  const [hallazgos, setHallazgos] = useState<Hallazgo[] | null>(null);

  useEffect(() => {
    let vigente = true;
    setHallazgos(null);
    pedir<Hallazgo[]>(`/negocios/${idNegocio}/ia/hallazgos`)
      .then((h) => vigente && setHallazgos(h))
      .catch(() => vigente && setHallazgos([]));
    return () => {
      vigente = false;
    };
  }, [idNegocio]);

  if (hallazgos === null) {
    return (
      <p className="py-6 text-center text-[0.9rem] text-[var(--texto-tenue)]">
        {t.asistente.hallazgosCargando}
      </p>
    );
  }

  if (hallazgos.length === 0) {
    return (
      <p className="py-6 text-center text-[0.9rem] text-[var(--texto-tenue)]">
        {t.asistente.hallazgosVacio}
      </p>
    );
  }

  return <TarjetasHallazgos items={hallazgos} />;
}

export function Panel() {
  const { negocioActivo, negocios, elegirNegocio } = useSesion();
  const t = useT();
  const [importaciones, setImportaciones] = useState<ImportacionResumen[]>([]);
  const [preset, setPreset] = useState<Preset>("90");
  const [idImportacion, setIdImportacion] = useState("");
  const [direccionProductos, setDireccionProductos] = useState<"mas" | "menos">(
    "mas",
  );

  const PRESETS: { valor: Preset; texto: string }[] = [
    { valor: "30", texto: t.panel.presetTreintaDias },
    { valor: "90", texto: t.panel.presetNoventaDias },
    { valor: "ano", texto: t.panel.presetEsteAno },
    { valor: "todo", texto: t.panel.presetTodo },
  ];

  const [resumen, setResumen] = useState<ResumenIndicadores | null>(null);
  const [resumenAnterior, setResumenAnterior] = useState<ResumenIndicadores | null>(null);
  const [tendencia, setTendencia] = useState<PuntoTendencia[]>([]);
  const [tendenciaSemanal, setTendenciaSemanal] = useState<PuntoTendenciaSemanal[]>([]);
  const [vistaTendencia, setVistaTendencia] = useState<"mes" | "semana">("mes");
  const [productos, setProductos] = useState<ProductoIndicador[]>([]);
  const [concentracion, setConcentracion] = useState<Concentracion | null>(null);
  const [estancados, setEstancados] = useState<ProductoEstancado[]>([]);
  const [ventasPorDia, setVentasPorDia] = useState<VentasPorDiaSemana[]>([]);
  const [ventasPorSucursal, setVentasPorSucursal] = useState<VentasPorSucursal[]>([]);
  const [ventasPorMedioPago, setVentasPorMedioPago] = useState<VentasPorMedioPago[]>([]);
  // Universo mas amplio de productos (no solo el top 6 que se muestra en la
  // tabla) en el periodo actual y en el anterior, solo para las Predicciones
  // - de ahi se calcula que va subiendo o bajando de verdad.
  const [productosTendenciaActual, setProductosTendenciaActual] = useState<ProductoIndicador[]>([]);
  const [productosTendenciaAnterior, setProductosTendenciaAnterior] = useState<ProductoIndicador[]>([]);

  const cargarImportaciones = useCallback(async () => {
    if (!negocioActivo) return;
    try {
      setImportaciones(
        await pedir<ImportacionResumen[]>(
          `/negocios/${negocioActivo.id}/importaciones`,
        ),
      );
    } catch {
      setImportaciones([]);
    }
  }, [negocioActivo]);

  useEffect(() => {
    cargarImportaciones();
  }, [cargarImportaciones]);

  // Al cambiar de negocio no se debe ver ni un instante el dato del anterior.
  useEffect(() => {
    setResumen(null);
    setResumenAnterior(null);
    setTendencia([]);
    setTendenciaSemanal([]);
    setProductos([]);
    setConcentracion(null);
    setEstancados([]);
    setVentasPorDia([]);
    setVentasPorSucursal([]);
    setVentasPorMedioPago([]);
    setProductosTendenciaActual([]);
    setProductosTendenciaAnterior([]);
  }, [negocioActivo?.id]);

  const rango = useMemo(() => rangoDePreset(preset), [preset]);

  const cargarIndicadores = useCallback(async () => {
    if (!negocioActivo) return;
    const parametros = new URLSearchParams();
    if (rango.desde) parametros.set("desde", rango.desde);
    if (rango.hasta) parametros.set("hasta", rango.hasta);
    if (idImportacion) parametros.set("idImportacion", idImportacion);
    const comun = parametros.toString();

    try {
      const [r, tend, tendSem, p, c, e, dsem, dsuc, dmp, ptend] = await Promise.all([
        pedir<ResumenIndicadores>(
          `/negocios/${negocioActivo.id}/indicadores/resumen?${comun}`,
        ),
        pedir<PuntoTendencia[]>(
          `/negocios/${negocioActivo.id}/indicadores/tendencia?${comun}`,
        ),
        pedir<PuntoTendenciaSemanal[]>(
          `/negocios/${negocioActivo.id}/indicadores/tendencia_semanal?${comun}`,
        ),
        pedir<ProductoIndicador[]>(
          `/negocios/${negocioActivo.id}/indicadores/productos?${comun}` +
            `${comun ? "&" : ""}direccion=${direccionProductos}&limite=6`,
        ),
        pedir<Concentracion>(
          `/negocios/${negocioActivo.id}/indicadores/concentracion?${comun}`,
        ),
        pedir<ProductoEstancado[]>(
          `/negocios/${negocioActivo.id}/indicadores/estancados?${comun}` +
            `${comun ? "&" : ""}diasSinVenta=${DIAS_ESTANCADO}`,
        ),
        pedir<VentasPorDiaSemana[]>(
          `/negocios/${negocioActivo.id}/indicadores/dia_semana?${comun}`,
        ),
        pedir<VentasPorSucursal[]>(
          `/negocios/${negocioActivo.id}/indicadores/ventas_sucursal?${comun}`,
        ),
        pedir<VentasPorMedioPago[]>(
          `/negocios/${negocioActivo.id}/indicadores/ventas_medio_pago?${comun}`,
        ),
        // Universo amplio de productos del periodo actual (no el top 6 de la
        // tabla) - base para calcular que va subiendo o bajando de verdad.
        pedir<ProductoIndicador[]>(
          `/negocios/${negocioActivo.id}/indicadores/productos?${comun}` +
            `${comun ? "&" : ""}direccion=mas&criterio=cantidad&limite=20`,
        ),
      ]);
      setResumen(r);
      setTendencia(tend);
      setTendenciaSemanal(tendSem);
      setProductos(p);
      setConcentracion(c);
      setEstancados(e);
      setVentasPorDia(dsem);
      setVentasPorSucursal(dsuc);
      setVentasPorMedioPago(dmp);
      setProductosTendenciaActual(ptend);

      const anterior = rangoAnterior(rango);
      if (anterior) {
        const paramsAnterior = new URLSearchParams({ ...anterior });
        if (idImportacion) paramsAnterior.set("idImportacion", idImportacion);
        pedir<ResumenIndicadores>(
          `/negocios/${negocioActivo.id}/indicadores/resumen?${paramsAnterior.toString()}`,
        )
          .then(setResumenAnterior)
          .catch(() => setResumenAnterior(null));
        pedir<ProductoIndicador[]>(
          `/negocios/${negocioActivo.id}/indicadores/productos?${paramsAnterior.toString()}` +
            `&direccion=mas&criterio=cantidad&limite=20`,
        )
          .then(setProductosTendenciaAnterior)
          .catch(() => setProductosTendenciaAnterior([]));
      } else {
        setResumenAnterior(null);
        setProductosTendenciaAnterior([]);
      }
    } catch {
      // Negocio sin datos procesados aun: no hay nada que mostrar todavia,
      // no es un error de la persona que lo usa.
    }
  }, [negocioActivo, rango, idImportacion, direccionProductos]);

  useEffect(() => {
    cargarIndicadores();
  }, [cargarIndicadores]);

  if (negocios.length === 0) {
    return (
      <div className="tarjeta-guia mx-auto max-w-md p-8 text-center">
        <h1 className="titulo-pagina">{t.negocios.creaTuPrimerNegocio}</h1>
        <p className="sub-pagina mx-auto max-w-[34ch]">
          {t.negocios.necesitasUnNegocio}
        </p>
        <Link to="/negocios" className="boton boton-primario mt-5">
          {t.negocios.irANegocios}
        </Link>
      </div>
    );
  }

  if (!negocioActivo) {
    return (
      <section className="flex flex-col gap-4">
        <div>
          <h1 className="titulo-pagina">{t.panel.eligeNegocio}</h1>
          <p className="sub-pagina">{t.panel.seleccionaCual}</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {negocios.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => elegirNegocio(n.id)}
              className="tarjeta-accion flex items-center gap-3 p-4 text-left"
            >
              <span className="min-w-0 flex-1 truncate font-semibold">
                {n.nombre}
              </span>
              <ArrowRight
                className="size-4 shrink-0 text-[var(--texto-debil)]"
                strokeWidth={1.75}
              />
            </button>
          ))}
        </div>
      </section>
    );
  }

  const procesadas = importaciones.filter((i) => i.procesado);
  const hayPanel = (resumen?.numeroVentas ?? 0) > 0;
  const moneda = negocioActivo.moneda;

  // Donut de concentracion: top 5 productos por ingreso + "Otros" (el resto).
  const topDonut = (concentracion?.productos ?? []).slice(0, 5);
  const sumaTopDonut = topDonut.reduce((acc, p) => acc + p.ingresos, 0);
  const otrosDonut = Math.max(0, (resumen?.ingresos ?? 0) - sumaTopDonut);
  const datosDonut = [
    ...topDonut.map((p, i) => ({
      nombre: p.nombre,
      valor: p.ingresos,
      color: COLORES_CATEGORICOS[i % COLORES_CATEGORICOS.length]!,
    })),
    ...(otrosDonut > 0 ? [{ nombre: t.panel.otros, valor: otrosDonut, color: "var(--grafico-otros)" }] : []),
  ];

  // Barras por dia de semana, siempre los 7 dias (0 si no hay ventas ese dia),
  // con el mejor y el peor dia destacados (patron de enfasis: 1 acento + gris).
  const porDia = new Map(ventasPorDia.map((v) => [v.diaSemana, v.ingresos]));
  const datosDiaSemana = ORDEN_SEMANA.map((dow) => ({
    dow,
    etiqueta: t.panel.dias[dow] ?? "",
    ingresos: porDia.get(dow) ?? 0,
  }));
  const maxDia = datosDiaSemana.reduce((m, d) => (d.ingresos > m.ingresos ? d : m), datosDiaSemana[0]!);
  const minDiaConVentas = datosDiaSemana
    .filter((d) => d.ingresos > 0)
    .reduce((m, d) => (m === null || d.ingresos < m.ingresos ? d : m), null as null | (typeof datosDiaSemana)[number]);

  // Predicciones reales (Semana 18): numeros calculados a partir de los
  // propios datos del negocio (utilidades/predicciones.ts), no texto fijo.
  const proyeccion = proyectarProximoMes(tendencia);
  const { subiendo, bajando } = calcularTendenciaProductos(
    productosTendenciaActual,
    productosTendenciaAnterior,
  );
  const estancadosParaDescuento = estancadosSinDuplicar(estancados, bajando);

  const tarjetasPredicciones: { titulo: string; texto: string }[] = [];
  if (proyeccion) {
    tarjetasPredicciones.push({
      titulo: t.asistente.prediccionIngresosTitulo,
      texto: t.asistente.prediccionIngresosTexto(
        formatoMoneda(proyeccion.probable, moneda),
        formatoMoneda(proyeccion.conservador, moneda),
        formatoMoneda(proyeccion.optimista, moneda),
      ),
    });
  } else {
    tarjetasPredicciones.push({
      titulo: t.asistente.prediccionSinDatosTitulo,
      texto: t.asistente.prediccionSinDatosTexto,
    });
  }
  for (const prod of subiendo) {
    tarjetasPredicciones.push({
      titulo: t.asistente.prediccionSubiendoTitulo(prod.nombre),
      texto: prod.esNuevoEnTendencia
        ? t.asistente.prediccionNuevoTendenciaTexto(formatoCompacto(prod.cantidadActual))
        : t.asistente.prediccionSubiendoTexto(`+${formatoPorcentaje(prod.variacionPct)}`),
    });
  }
  for (const prod of bajando) {
    tarjetasPredicciones.push({
      titulo: t.asistente.prediccionBajandoTitulo(prod.nombre),
      texto: t.asistente.prediccionBajandoTexto(formatoPorcentaje(prod.variacionPct)),
    });
  }
  if (estancadosParaDescuento.length > 0) {
    const [primero, ...resto] = estancadosParaDescuento;
    tarjetasPredicciones.push({
      titulo: t.asistente.prediccionEstancadosTitulo,
      texto: t.asistente.prediccionEstancadosTexto(primero!.nombre, resto.length),
    });
  }
  if (proyeccion && bajando.length === 0 && estancadosParaDescuento.length === 0) {
    tarjetasPredicciones.push({
      titulo: t.asistente.prediccionSinRiesgosTitulo,
      texto: t.asistente.prediccionSinRiesgosTexto,
    });
  }

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="titulo-pagina">{t.panel.resumenDe(negocioActivo.nombre)}</h1>
        <div className="flex items-center gap-3">
          <Link
            to={`/negocios/${negocioActivo.id}`}
            className="inline-flex items-center gap-1.5 text-[0.83rem] font-medium text-[var(--texto-tenue)] transition-colors hover:text-[var(--texto)]"
          >
            <Settings2 className="size-4" strokeWidth={1.75} />
            {t.panel.editarNegocio}
          </Link>
          <Link to="/importar" className="boton boton-primario">
            <Upload className="size-4" strokeWidth={2} />
            {t.panel.subirDatos}
          </Link>
        </div>
      </div>

      {/* archivos subidos: acceso directo y visible, no algo que haya que
          bajar hasta el final del dashboard para encontrar (Semana 18) */}
      {importaciones.length > 0 && (
        <Link
          to={`/negocios/${negocioActivo.id}/archivos`}
          className="tarjeta flex items-center gap-3 p-4 text-[0.85rem] font-medium text-[var(--texto-tenue)] transition-colors hover:bg-[var(--superficie-2)]"
        >
          <FileSpreadsheet className="size-4 shrink-0" strokeWidth={1.75} />
          <span className="flex-1">{t.panel.verArchivosSubidos(importaciones.length)}</span>
          <ArrowRight className="size-4 shrink-0" strokeWidth={1.75} />
        </Link>
      )}

      {importaciones.length === 0 && (
        <div className="tarjeta flex flex-col items-center gap-4 px-6 py-12 text-center">
          <span className="insignia">
            <FileSpreadsheet className="size-5" strokeWidth={1.75} />
          </span>
          <div>
            <h2 className="text-[1.15rem] font-semibold">{t.panel.todaviaNoHayDatos}</h2>
            <p className="mx-auto mt-1.5 max-w-[46ch] text-[0.92rem] text-[var(--texto-tenue)]">
              {t.panel.sube1}
            </p>
          </div>
          <Link to="/importar" className="boton boton-primario">
            <Upload className="size-4" strokeWidth={2} />
            {t.panel.subirDatos}
          </Link>
        </div>
      )}

      {importaciones.length > 0 && !hayPanel && (
        <div className="tarjeta flex items-center gap-3 p-4">
          <Info className="size-5 shrink-0 text-[var(--acento)]" strokeWidth={1.75} />
          <p className="text-[0.9rem] text-[var(--texto-tenue)]">
            {t.panel.archivosNoProcesados}
          </p>
        </div>
      )}

      {hayPanel && (
        <>
          {/* filtros: una sola fila, arriba de todo lo que afectan */}
          <div className="flex flex-wrap items-center gap-2">
            {PRESETS.map((p) => (
              <button
                key={p.valor}
                type="button"
                onClick={() => setPreset(p.valor)}
                className={`chip transition-colors ${
                  preset === p.valor ? "chip-acento" : "hover:bg-[var(--superficie-2)]"
                }`}
              >
                {p.texto}
              </button>
            ))}
            {procesadas.length > 1 && (
              <select
                className="select-minimo ml-auto"
                value={idImportacion}
                onChange={(e) => setIdImportacion(e.target.value)}
              >
                <option value="">{t.panel.todoElNegocio}</option>
                {procesadas.map((i) => (
                  <option key={i.id} value={i.id}>
                    {t.panel.soloArchivo(i.archivo)}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* KPIs */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="tarjeta p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="stat-label">{t.panel.kpiIngresos}</p>
                <Delta
                  actual={resumen!.ingresos}
                  anterior={resumenAnterior?.ingresos}
                  ventasActual={resumen!.numeroVentas}
                  ventasAnterior={resumenAnterior?.numeroVentas}
                />
              </div>
              <p className="stat-valor mt-1">
                {formatoMoneda(resumen!.ingresos, moneda)}
              </p>
              <p className="stat-nota mt-1">{t.panel.ventasUnidad(resumen!.numeroVentas)}</p>
            </div>
            <div className="tarjeta p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="stat-label">{t.panel.kpiMargen}</p>
                <Delta
                  actual={resumen!.margen}
                  anterior={resumenAnterior?.margen}
                  ventasActual={resumen!.numeroVentas}
                  ventasAnterior={resumenAnterior?.numeroVentas}
                />
              </div>
              <p className="stat-valor mt-1">
                {formatoMoneda(resumen!.margen, moneda)}
              </p>
              <p className={`stat-nota mt-1 ${resumen!.margenPorcentaje >= 0 ? "pos" : "neg"}`}>
                {t.panel.sobreIngresos(formatoPorcentaje(resumen!.margenPorcentaje))}
              </p>
            </div>
            <div className="tarjeta p-4">
              <p className="stat-label">{t.panel.kpiCostos}</p>
              <p className="stat-valor mt-1">
                {formatoMoneda(resumen!.costos, moneda)}
              </p>
              <p className="stat-nota mt-1">
                {resumen!.costos === 0 ? t.panel.sinCostoCargado : t.panel.enElPeriodo}
              </p>
            </div>
            <div className="tarjeta p-4">
              <p className="stat-label">{t.panel.kpiTicketPromedio}</p>
              <p className="stat-valor mt-1">
                {formatoMoneda(resumen!.ticketPromedio, moneda)}
              </p>
              <p className="stat-nota mt-1">{t.panel.porVenta}</p>
            </div>
          </div>

          {/* alertas: lectura simple y humana de los indicadores */}
          <div className="flex flex-col gap-2">
            {resumen!.margenPorcentaje < 0 && (
              <p className="aviso">
                <TrendingDown className="size-4 shrink-0" strokeWidth={1.75} />
                <span>{t.panel.alertaPerdida}</span>
              </p>
            )}
            {resumen!.margenPorcentaje >= 0 && resumen!.margenPorcentaje < 10 && (
              <p className="aviso aviso-advertencia">
                <TrendingDown className="size-4 shrink-0" strokeWidth={1.75} />
                <span>
                  {t.panel.alertaMargenBajo(formatoPorcentaje(resumen!.margenPorcentaje))}
                </span>
              </p>
            )}
            {resumen!.margenPorcentaje >= 10 && (
              <p className="aviso aviso-positivo">
                <TrendingUp className="size-4 shrink-0" strokeWidth={1.75} />
                <span>
                  {t.panel.alertaBuenMargen(formatoPorcentaje(resumen!.margenPorcentaje))}
                </span>
              </p>
            )}
            {productos[0] && (
              <p className="aviso aviso-info">
                <Trophy className="size-4 shrink-0 text-[var(--dorado)]" strokeWidth={1.75} />
                <span>
                  {t.panel.productoDestacado(
                    direccionProductos === "mas" ? t.panel.masVendido : t.panel.menosVendido,
                    productos[0].nombre,
                    formatoCompacto(productos[0].cantidad),
                  )}
                </span>
              </p>
            )}
            {concentracion &&
              concentracion.numeroProductos > 0 &&
              concentracion.totalProductos > concentracion.numeroProductos && (
                <p className="aviso aviso-info">
                  <PieChartIcono className="size-4 shrink-0" strokeWidth={1.75} />
                  <span>
                    {t.panel.alertaConcentracion(
                      concentracion.numeroProductos,
                      concentracion.totalProductos,
                      formatoPorcentaje(concentracion.porcentajeIngresos),
                    )}
                  </span>
                </p>
              )}
            {estancados.length > 0 && (
              <div className="aviso aviso-advertencia flex-col items-start">
                <div className="flex items-center gap-2">
                  <PackageX className="size-4 shrink-0" strokeWidth={1.75} />
                  <span>{t.panel.alertaEstancados(estancados.length, DIAS_ESTANCADO)}</span>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5 pl-6">
                  {estancados.slice(0, 6).map((p) => (
                    <span key={p.idProducto} className="chip">
                      {p.nombre}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* tres graficos chicos: tendencia, de donde viene el ingreso, y que dia vende mas */}
          <div className="grid gap-3 lg:grid-cols-3">
            <div className="tarjeta p-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[0.8rem] font-semibold">
                  {vistaTendencia === "mes" ? t.panel.ingresosPorMes : t.panel.ingresosPorSemana}
                  <AyudaGrafico titulo={t.panel.ayudaTendenciaTitulo} texto={t.panel.ayudaTendenciaTexto} />
                </div>
                <div className="flex gap-1 rounded-md bg-[var(--superficie-2)] p-0.5 text-[0.7rem]">
                  <button
                    type="button"
                    onClick={() => setVistaTendencia("mes")}
                    className={`rounded px-2 py-0.5 transition-colors ${
                      vistaTendencia === "mes"
                        ? "bg-[var(--superficie)] font-semibold shadow-sm"
                        : "text-[var(--texto-tenue)]"
                    }`}
                  >
                    {t.panel.porMes}
                  </button>
                  <button
                    type="button"
                    onClick={() => setVistaTendencia("semana")}
                    className={`rounded px-2 py-0.5 transition-colors ${
                      vistaTendencia === "semana"
                        ? "bg-[var(--superficie)] font-semibold shadow-sm"
                        : "text-[var(--texto-tenue)]"
                    }`}
                  >
                    {t.panel.porSemana}
                  </button>
                </div>
              </div>
              {(vistaTendencia === "mes" ? tendencia.length : tendenciaSemanal.length) === 0 ? (
                <p className="py-8 text-center text-[0.8rem] text-[var(--texto-tenue)]">
                  {t.panel.sinTendencia}
                </p>
              ) : (
                <div className="h-40 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={
                        vistaTendencia === "mes"
                          ? tendencia.map((pt) => ({
                              etiqueta: nombreMes(pt.ano, pt.mes),
                              ingresos: pt.ingresos,
                            }))
                          : tendenciaSemanal.map((pt) => ({
                              etiqueta: nombreSemana(pt.inicioSemana),
                              ingresos: pt.ingresos,
                            }))
                      }
                      margin={{ top: 4, right: 4, left: 0, bottom: 0 }}
                    >
                      <CartesianGrid vertical={false} stroke="var(--borde)" strokeDasharray="0" />
                      <XAxis
                        dataKey="etiqueta"
                        tickLine={false}
                        axisLine={false}
                        tick={{ fill: "var(--texto-debil)", fontSize: 11 }}
                      />
                      <YAxis hide />
                      <Tooltip
                        formatter={(valor: number) => formatoMoneda(valor, moneda)}
                        labelStyle={{ color: "var(--texto)", fontWeight: 600 }}
                        contentStyle={{
                          background: "var(--superficie)",
                          border: "1px solid var(--borde)",
                          borderRadius: 8,
                          fontSize: "0.8rem",
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="ingresos"
                        stroke="var(--acento)"
                        strokeWidth={2}
                        fill="var(--acento)"
                        fillOpacity={0.12}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="tarjeta p-4">
              <div className="mb-2 flex items-center gap-1.5 text-[0.8rem] font-semibold">
                {t.panel.concentracionTitulo}
                <AyudaGrafico titulo={t.panel.ayudaConcentracionTitulo} texto={t.panel.ayudaConcentracionTexto} />
              </div>
              {datosDonut.length === 0 ? (
                <p className="py-8 text-center text-[0.8rem] text-[var(--texto-tenue)]">
                  {t.panel.sinProductos}
                </p>
              ) : (
                <div className="flex items-center gap-3">
                  <div className="h-40 w-1/2 shrink-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <GraficoTorta>
                        <Pie
                          data={datosDonut}
                          dataKey="valor"
                          nameKey="nombre"
                          innerRadius="58%"
                          outerRadius="90%"
                          paddingAngle={2}
                          stroke="var(--superficie)"
                          strokeWidth={2}
                        >
                          {datosDonut.map((d) => (
                            <Cell key={d.nombre} fill={d.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(valor: number) => formatoMoneda(valor, moneda)}
                          contentStyle={{
                            background: "var(--superficie)",
                            border: "1px solid var(--borde)",
                            borderRadius: 8,
                            fontSize: "0.8rem",
                          }}
                        />
                      </GraficoTorta>
                    </ResponsiveContainer>
                  </div>
                  <ul className="flex-1 space-y-1.5 text-[0.78rem]">
                    {datosDonut.map((d) => (
                      <li key={d.nombre} className="flex items-center gap-1.5">
                        <span
                          className="size-2 shrink-0 rounded-full"
                          style={{ background: d.color }}
                        />
                        <span className="min-w-0 flex-1 truncate text-[var(--texto-tenue)]">
                          {d.nombre}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="tarjeta p-4">
              <div className="mb-2 flex items-center gap-1.5 text-[0.8rem] font-semibold">
                {t.panel.ingresosPorDiaSemana}
                <AyudaGrafico titulo={t.panel.ayudaDiaSemanaTitulo} texto={t.panel.ayudaDiaSemanaTexto} />
              </div>
              <div className="h-40 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={datosDiaSemana} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                    <XAxis
                      dataKey="etiqueta"
                      tickLine={false}
                      axisLine={false}
                      tick={{ fill: "var(--texto-debil)", fontSize: 11 }}
                    />
                    <YAxis hide />
                    <Tooltip
                      formatter={(valor: number) => formatoMoneda(valor, moneda)}
                      contentStyle={{
                        background: "var(--superficie)",
                        border: "1px solid var(--borde)",
                        borderRadius: 8,
                        fontSize: "0.8rem",
                      }}
                    />
                    <Bar dataKey="ingresos" radius={[4, 4, 0, 0]} maxBarSize={28}>
                      {datosDiaSemana.map((d) => (
                        <Cell
                          key={d.dow}
                          fill={
                            d === maxDia
                              ? "var(--dorado)"
                              : d === minDiaConVentas
                                ? "var(--grafico-otros)"
                                : "var(--acento)"
                          }
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              {maxDia.ingresos > 0 && (
                <p className="mt-1 text-center text-[0.78rem] text-[var(--texto-debil)]">
                  {t.panel.diaMasVentas(maxDia.etiqueta)}
                </p>
              )}
            </div>
          </div>

          {/* hallazgos: seccion propia, separada de predicciones (Semana 18) */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 text-[0.95rem] font-semibold">
                <Lightbulb className="size-4 text-[var(--acento)]" strokeWidth={1.75} />
                {t.asistente.pestanaHallazgos}
              </h2>
              <span className="chip chip-acento">{t.asistente.generadoAutomaticamente}</span>
            </div>
            <HallazgosReales idNegocio={negocioActivo.id} />
          </div>

          {/* predicciones: seccion propia, separada de hallazgos (Semana 18) */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 text-[0.95rem] font-semibold">
                <TrendingUp className="size-4 text-[var(--acento)]" strokeWidth={1.75} />
                {t.asistente.pestanaPredicciones}
              </h2>
              <span className="chip chip-acento">{t.asistente.datosCalculados}</span>
            </div>
            <TarjetasHallazgos items={tarjetasPredicciones} />
          </div>

          {/* productos */}
          <div className="tarjeta p-4">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 text-[0.85rem] font-semibold">
                {t.panel.productosTitulo}
                <AyudaGrafico titulo={t.panel.ayudaProductosTitulo} texto={t.panel.ayudaProductosTexto} />
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setDireccionProductos("mas")}
                  className={`chip ${direccionProductos === "mas" ? "chip-acento" : ""}`}
                >
                  {t.panel.masVendidos}
                </button>
                <button
                  type="button"
                  onClick={() => setDireccionProductos("menos")}
                  className={`chip ${direccionProductos === "menos" ? "chip-acento" : ""}`}
                >
                  {t.panel.menosVendidos}
                </button>
              </div>
            </div>
            {productos.length === 0 ? (
              <p className="py-6 text-center text-[0.85rem] text-[var(--texto-tenue)]">
                {t.panel.sinProductos}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-[0.85rem]">
                  <thead>
                    <tr className="text-left text-[0.78rem] text-[var(--texto-debil)]">
                      <th className="pb-2 font-medium">{t.panel.columnaProducto}</th>
                      <th className="pb-2 font-medium">{t.panel.columnaCantidad}</th>
                      <th className="pb-2 font-medium">{t.panel.columnaIngresos}</th>
                      <th className="pb-2 font-medium">{t.panel.columnaMargen}</th>
                      <th className="pb-2 font-medium">{t.panel.columnaMargenUnitario}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {productos.map((p) => (
                      <tr key={p.idProducto} className="border-t border-[var(--borde)]">
                        <td className="max-w-[16rem] truncate py-2 pr-3 font-medium">
                          {p.nombre}
                        </td>
                        <td className="py-2 pr-3 font-mono tabular-nums">
                          {formatoCompacto(p.cantidad)}
                        </td>
                        <td className="py-2 pr-3 font-mono tabular-nums">
                          {formatoMoneda(p.ingresos, moneda)}
                        </td>
                        <td className="py-2 pr-3 font-mono tabular-nums">
                          {formatoMoneda(p.margen, moneda)}
                        </td>
                        <td className="py-2 font-mono tabular-nums text-[var(--texto-tenue)]">
                          {formatoMoneda(p.margenUnitario, moneda)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* sucursal / medio de pago: opcionales (solo si el archivo trajo esa columna),
              y de todos modos secundarias frente a lo de arriba - plegadas por defecto. */}
          {(ventasPorSucursal.length > 0 || ventasPorMedioPago.length > 0) && (
            <details className="tarjeta group p-4">
              <summary className="flex cursor-pointer list-none items-center justify-between text-[0.85rem] font-medium text-[var(--texto-tenue)]">
                {t.panel.verMasDetalle}
                <ChevronDown
                  className="size-4 shrink-0 transition-transform group-open:rotate-180"
                  strokeWidth={2}
                />
              </summary>
            <div className="mt-3 grid gap-3 lg:grid-cols-2">
              {ventasPorSucursal.length > 0 && (
                <div className="tarjeta p-4">
                  <p className="mb-3 text-[0.85rem] font-semibold">{t.panel.sucursalTitulo}</p>
                  <div className="overflow-x-auto">
                    <table className="w-full text-[0.85rem]">
                      <thead>
                        <tr className="text-left text-[0.78rem] text-[var(--texto-debil)]">
                          <th className="pb-2 font-medium">{t.panel.columnaSucursal}</th>
                          <th className="pb-2 font-medium">{t.panel.columnaVentas}</th>
                          <th className="pb-2 font-medium">{t.panel.columnaIngresos}</th>
                          <th className="pb-2 font-medium">{t.panel.columnaMargen}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {ventasPorSucursal.map((s) => (
                          <tr key={s.idSucursal} className="border-t border-[var(--borde)]">
                            <td className="max-w-[12rem] truncate py-2 pr-3 font-medium">
                              {s.nombre}
                            </td>
                            <td className="py-2 pr-3 font-mono tabular-nums">
                              {formatoCompacto(s.numeroVentas)}
                            </td>
                            <td className="py-2 pr-3 font-mono tabular-nums">
                              {formatoMoneda(s.ingresos, moneda)}
                            </td>
                            <td className="py-2 font-mono tabular-nums">
                              {formatoMoneda(s.margen, moneda)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {ventasPorMedioPago.length > 0 && (
                <div className="tarjeta p-4">
                  <p className="mb-3 text-[0.85rem] font-semibold">{t.panel.medioPagoTitulo}</p>
                  <div className="overflow-x-auto">
                    <table className="w-full text-[0.85rem]">
                      <thead>
                        <tr className="text-left text-[0.78rem] text-[var(--texto-debil)]">
                          <th className="pb-2 font-medium">{t.panel.columnaMedioPago}</th>
                          <th className="pb-2 font-medium">{t.panel.columnaVentas}</th>
                          <th className="pb-2 font-medium">{t.panel.columnaIngresos}</th>
                          <th className="pb-2 font-medium">{t.panel.columnaMargen}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {ventasPorMedioPago.map((m) => (
                          <tr key={m.idMedioPago} className="border-t border-[var(--borde)]">
                            <td className="max-w-[12rem] truncate py-2 pr-3 font-medium">
                              {m.nombre}
                            </td>
                            <td className="py-2 pr-3 font-mono tabular-nums">
                              {formatoCompacto(m.numeroVentas)}
                            </td>
                            <td className="py-2 pr-3 font-mono tabular-nums">
                              {formatoMoneda(m.ingresos, moneda)}
                            </td>
                            <td className="py-2 font-mono tabular-nums">
                              {formatoMoneda(m.margen, moneda)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
            </details>
          )}
        </>
      )}
    </section>
  );
}
