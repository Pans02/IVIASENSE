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
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  Info,
  Lightbulb,
  MessageCircle,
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
  diasDestacados,
  estancadosSinDuplicar,
  proyectarMargenProximoMes,
  proyectarProximoMes,
  riesgoConcentracionProducto,
} from "../../utilidades/predicciones";

type Preset = "30" | "90" | "ano" | "todo";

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

/** Proyeccion de ingresos del proximo mes (Semana 19): antes era una sola
 * oracion larga ("Estimacion central: X. Podria ir desde Y (conservador)
 * hasta Z (optimista)...") donde los 3 numeros se leian todos igual, en el
 * mismo tono - habia que leer la frase completa para separarlos. Ahora el
 * numero central es el mas grande (es la respuesta principal), y conservador/
 * optimista son dos bloques cortos, cada uno con su propio color Y su propio
 * icono - nunca solo color, para que tambien se entienda sin distinguir
 * verde de ambar (WCAG 1.4.1, no depender solo del color). Los 3 valores
 * salen de utilidades/predicciones.ts; esto solo cambia como se presentan. */
function TarjetaProyeccionIngresos({
  proyeccion,
  moneda,
  titulo,
  pie,
}: {
  proyeccion: { probable: number; conservador: number; optimista: number };
  moneda: string;
  /** Por defecto, "Ingresos estimados del proximo mes" - se sobreescribe
   * para reusar la misma tarjeta con la proyeccion de margen (Semana 20). */
  titulo?: string;
  pie?: string;
}) {
  const t = useT();
  const rango = Math.max(1, proyeccion.optimista - proyeccion.conservador);
  const posicionCentral = Math.min(
    100,
    Math.max(0, ((proyeccion.probable - proyeccion.conservador) / rango) * 100),
  );

  return (
    <div className="tarjeta p-4 sm:col-span-2">
      <div className="flex items-center gap-2">
        <Sparkles className="size-4 text-[var(--acento)]" strokeWidth={1.75} aria-hidden="true" />
        <span className="font-semibold">{titulo ?? t.asistente.prediccionIngresosTitulo}</span>
      </div>

      <p className="mt-2.5 font-mono text-[1.6rem] font-semibold tabular-nums">
        {formatoMoneda(proyeccion.probable, moneda)}
      </p>
      <p className="text-[0.78rem] text-[var(--texto-tenue)]">
        {t.asistente.prediccionCentralEtiqueta}
      </p>

      <div
        className="relative my-3.5 h-1.5 rounded-full bg-[linear-gradient(90deg,var(--advertencia),var(--positivo))] opacity-50"
        role="img"
        aria-label={t.asistente.prediccionRangoAria(
          formatoMoneda(proyeccion.conservador, moneda),
          formatoMoneda(proyeccion.optimista, moneda),
        )}
      >
        <div
          className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[var(--superficie)] bg-[var(--acento)] shadow-[var(--sombra-1)]"
          style={{ left: `${posicionCentral}%` }}
        />
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div className="flex items-start gap-2 rounded-lg bg-[color-mix(in_srgb,var(--advertencia)_12%,transparent)] p-2.5">
          <TrendingDown
            className="mt-0.5 size-4 shrink-0 text-[var(--advertencia)]"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <p className="text-[0.68rem] font-semibold uppercase tracking-wide text-[var(--advertencia)]">
              {t.asistente.prediccionConservadorEtiqueta}
            </p>
            <p className="truncate font-mono text-[0.92rem] font-semibold tabular-nums">
              {formatoMoneda(proyeccion.conservador, moneda)}
            </p>
          </div>
        </div>
        <div className="flex items-start gap-2 rounded-lg bg-[color-mix(in_srgb,var(--positivo)_12%,transparent)] p-2.5">
          <TrendingUp
            className="mt-0.5 size-4 shrink-0 text-[var(--positivo)]"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <p className="text-[0.68rem] font-semibold uppercase tracking-wide text-[var(--positivo)]">
              {t.asistente.prediccionOptimistaEtiqueta}
            </p>
            <p className="truncate font-mono text-[0.92rem] font-semibold tabular-nums">
              {formatoMoneda(proyeccion.optimista, moneda)}
            </p>
          </div>
        </div>
      </div>

      <p className="mt-2.5 text-[0.78rem] text-[var(--texto-tenue)]">
        {pie ?? t.asistente.prediccionIngresosPie}
      </p>
    </div>
  );
}

/** Esqueleto de carga (Semana 19): mismo alto y forma que las tarjetas reales
 * que van a aparecer, en vez de un texto de "Cargando..." que hace saltar el
 * layout cuando llega el contenido real. `aria-hidden` porque es puramente
 * decorativo; el estado real para lectores de pantalla es el aria-busy del
 * contenedor que lo usa. */
function EsqueletoTarjetas({ cantidad }: { cantidad: number }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2" aria-hidden="true">
      {Array.from({ length: cantidad }).map((_, i) => (
        <div key={i} className="tarjeta animate-pulse p-4">
          <div className="flex items-center gap-2">
            <div className="size-4 rounded-full bg-[var(--superficie-2)]" />
            <div className="h-3.5 w-2/3 rounded bg-[var(--superficie-2)]" />
          </div>
          <div className="mt-2.5 h-3 w-full rounded bg-[var(--superficie-2)]" />
          <div className="mt-1.5 h-3 w-5/6 rounded bg-[var(--superficie-2)]" />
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
      <div role="status" aria-busy="true" aria-live="polite">
        <span className="sr-only">{t.asistente.hallazgosCargando}</span>
        <EsqueletoTarjetas cantidad={2} />
      </div>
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
  // "todo" por defecto (Semana 19): recien subido un archivo, o entrando por
  // primera vez a un negocio, la persona no sabe en que rango de fechas
  // cayeron sus datos - arrancar en "90 dias" hacia sus propios datos reales
  // (que pueden ser de hace mas de un ano) mostraba "no hay nada" con datos
  // ya procesados. "Todo" siempre muestra algo si algo se proceso.
  const [preset, setPreset] = useState<Preset>("todo");
  const [idImportacion, setIdImportacion] = useState("");
  const [direccionProductos, setDireccionProductos] = useState<"mas" | "menos">(
    "mas",
  );
  // Paginas de 6 filas (Semana 19): antes se pedian solo 6 productos al
  // servidor y esos eran los unicos que existian para la persona - si un
  // hallazgo o la alerta de concentracion mencionaba "12 productos", 6 de
  // ellos no se podian ver en ningun lado. Se pide hasta el maximo permitido
  // (50, ver indicadores.esquemas.ts) y se hojea de a 6 sin agrandar la
  // tarjeta.
  const PRODUCTOS_POR_PAGINA = 6;
  const [paginaProductos, setPaginaProductos] = useState(0);

  const PRESETS: { valor: Preset; texto: string }[] = [
    { valor: "30", texto: t.panel.presetTreintaDias },
    { valor: "90", texto: t.panel.presetNoventaDias },
    { valor: "ano", texto: t.panel.presetEsteAno },
    { valor: "todo", texto: t.panel.presetTodo },
  ];

  // Distingue "todavia no llego la respuesta" de "llego y no hay ventas"
  // (Semana 19): antes las dos se veian igual por una fraccion de segundo
  // justo despues de entrar al panel o cambiar de negocio - el aviso de
  // "no hay ventas en este periodo" alcanzaba a mostrarse un instante aunque
  // sí hubiera datos, solo porque la respuesta real todavia no llegaba.
  const [cargandoIndicadores, setCargandoIndicadores] = useState(true);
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
    setCargandoIndicadores(true);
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
    setCargandoIndicadores(true);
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
            `${comun ? "&" : ""}direccion=${direccionProductos}&limite=50`,
        ),
        pedir<Concentracion>(
          `/negocios/${negocioActivo.id}/indicadores/concentracion?${comun}`,
        ),
        pedir<ProductoEstancado[]>(
          `/negocios/${negocioActivo.id}/indicadores/estancados?${comun}`,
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
      setPaginaProductos(0);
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
    } finally {
      setCargandoIndicadores(false);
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
  const totalPaginasProductos = Math.max(
    1,
    Math.ceil(productos.length / PRODUCTOS_POR_PAGINA),
  );
  const paginaProductosSegura = Math.min(paginaProductos, totalPaginasProductos - 1);
  const productosVisibles = productos.slice(
    paginaProductosSegura * PRODUCTOS_POR_PAGINA,
    paginaProductosSegura * PRODUCTOS_POR_PAGINA + PRODUCTOS_POR_PAGINA,
  );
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

  // Predicciones reales (Semana 18, ampliadas Semana 20): numeros calculados
  // a partir de los propios datos del negocio (utilidades/predicciones.ts),
  // no texto fijo. Antes solo miraban ingresos y productos; ahora tambien
  // margen, dias de la semana y dependencia de un solo producto - mas
  // angulos reales, no mas relleno (cada uno tiene su propio umbral y se
  // omite si el dato no dice nada).
  const proyeccion = proyectarProximoMes(tendencia);
  const proyeccionMargen = proyectarMargenProximoMes(tendencia);
  // Solo vale la pena una tarjeta de margen aparte si su ritmo diverge del
  // de ingresos (15 puntos porcentuales o mas): si van a la par, mostrar los
  // dos numeros sería duplicar informacion, no dar una idea nueva.
  const DIVERGENCIA_MARGEN_INGRESOS = 0.15;
  const margenDiverge =
    proyeccion &&
    proyeccionMargen &&
    Math.abs(proyeccionMargen.crecimientoPromedio - proyeccion.crecimientoPromedio) >=
      DIVERGENCIA_MARGEN_INGRESOS;

  // Bug real (Semana 22): con el preset "Todo" no existe un "periodo
  // anterior" valido con el que comparar (rangoAnterior devuelve null - un
  // archivo de hace 2 anos no tiene con que compararse "contra antes de
  // todo"). Sin este chequeo, productosTendenciaAnterior llegaba vacio y
  // TODO producto con volumen se marcaba "nuevo en tendencia" (cantidad
  // anterior = 0 por defecto) - incluso uno que ademas aparecia como
  // "estancado" (sin ventas hace mucho) en la tarjeta de al lado. Sin un
  // periodo real que comparar, mejor no mostrar la tendencia que inventar
  // una contradictoria.
  const hayPeriodoComparable = rangoAnterior(rango) !== null;
  const { subiendo, bajando } = hayPeriodoComparable
    ? calcularTendenciaProductos(productosTendenciaActual, productosTendenciaAnterior)
    : { subiendo: [], bajando: [] };
  const estancadosParaDescuento = estancadosSinDuplicar(estancados, bajando);
  const { fuerte: diaFuerte, debil: diaDebil } = diasDestacados(datosDiaSemana);
  const riesgoConcentracion = riesgoConcentracionProducto(productos[0], resumen?.ingresos ?? 0);

  // La proyeccion de ingresos (y la de margen, si diverge) se muestran aparte
  // con TarjetaProyeccionIngresos (mas visual que titulo+texto plano); solo
  // entra a esta lista generica el aviso de "aun no hay datos".
  const tarjetasPredicciones: { titulo: string; texto: string }[] = [];
  if (!proyeccion) {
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
  if (diaFuerte) {
    tarjetasPredicciones.push({
      // Nombre completo, no la abreviatura del grafico ("Lun"): "diaFuerte"
      // sale del mismo datosDiaSemana que dibuja las barras, asi que aca se
      // resuelve el nombre para leer en una oracion (singular).
      titulo: t.asistente.prediccionDiaFuerteTitulo(t.panel.diasCompletos[diaFuerte.dow] ?? ""),
      texto: t.asistente.prediccionDiaFuerteTexto(formatoMoneda(diaFuerte.ingresos, moneda)),
    });
  }
  if (diaDebil) {
    tarjetasPredicciones.push({
      // Plural ya armado en el diccionario (diasPlural), no con una "s" a
      // mano: "Lunes"+"s" quedaria mal.
      titulo: t.asistente.prediccionDiaDebilTitulo(t.panel.diasPlural[diaDebil.dow] ?? ""),
      texto: t.asistente.prediccionDiaDebilTexto,
    });
  }
  if (riesgoConcentracion) {
    tarjetasPredicciones.push({
      titulo: t.asistente.prediccionRiesgoConcentracionTitulo,
      texto: t.asistente.prediccionRiesgoConcentracionTexto(
        riesgoConcentracion.nombreProducto,
        formatoPorcentaje(riesgoConcentracion.porcentaje),
      ),
    });
  }
  const hayAlgunaSenalDeRiesgo =
    bajando.length > 0 ||
    estancadosParaDescuento.length > 0 ||
    Boolean(diaDebil) ||
    Boolean(riesgoConcentracion);
  if (proyeccion && !hayAlgunaSenalDeRiesgo) {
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

      {/* Sin archivos subidos Y sin ventas: un negocio con datos cargados por
          otra via (p. ej. los datos de ejemplo) no debe decir "no hay datos"
          al lado de sus propias cifras. */}
      {importaciones.length === 0 && !cargandoIndicadores && !hayPanel && (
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

      {/* Esqueleto mientras se espera la primera respuesta de indicadores
          (Semana 19): sin esto, justo al entrar al panel o cambiar de rango,
          "no hay ventas en este periodo" alcanzaba a mostrarse un instante
          aunque la respuesta real (con ventas) estuviera en camino - se veia
          como si la carga hubiera fallado. */}
      {importaciones.length > 0 && cargandoIndicadores && (
        <div role="status" aria-live="polite" aria-busy="true">
          <span className="sr-only">{t.panel.cargandoResumen}</span>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-hidden="true">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="tarjeta animate-pulse p-4">
                <div className="h-3 w-1/2 rounded bg-[var(--superficie-2)]" />
                <div className="mt-3 h-6 w-3/4 rounded bg-[var(--superficie-2)]" />
                <div className="mt-2 h-2.5 w-1/3 rounded bg-[var(--superficie-2)]" />
              </div>
            ))}
          </div>
        </div>
      )}

      {importaciones.length > 0 && !cargandoIndicadores && !hayPanel && (
        <div className="tarjeta flex flex-wrap items-center gap-3 p-4">
          <Info className="size-5 shrink-0 text-[var(--acento)]" strokeWidth={1.75} />
          <p className="min-w-0 flex-1 text-[0.9rem] text-[var(--texto-tenue)]">
            {/* Dos causas muy distintas para el mismo "no hay panel" (Semana 19):
                o de verdad no se proceso ningun archivo, o si se proceso pero el
                preset de fechas activo (90 dias por defecto) no cubre esas
                ventas - antes se mostraba el mismo mensaje ambiguo para las dos,
                dejando pensar que la carga habia fallado cuando en realidad solo
                habia que mirar otro rango. */}
            {procesadas.length > 0 ? t.panel.sinVentasEnRango : t.panel.archivosNoProcesados}
          </p>
          {procesadas.length > 0 && preset !== "todo" && (
            <button
              type="button"
              onClick={() => setPreset("todo")}
              className="boton boton-secundario shrink-0"
            >
              {t.panel.presetTodo}
            </button>
          )}
        </div>
      )}

      {!cargandoIndicadores && hayPanel && (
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
          <div className="flex items-center gap-1.5 text-[0.8rem] font-medium text-[var(--texto-tenue)]">
            {t.panel.resumenDelPeriodo}
            <AyudaGrafico titulo={t.panel.ayudaKpisTitulo} texto={t.panel.ayudaKpisTexto} />
          </div>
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

          {/* Confianza en los datos (Semana 22): un lugar visible, pero
              discreto, para invitar a comprobar cualquier cifra en vez de
              solo confiar o desconfiar en silencio - el chat responde
              consultando estos mismos datos, nunca inventa un numero nuevo. */}
          <Link
            to="/asistente"
            className="inline-flex w-fit items-center gap-1.5 text-[0.8rem] text-[var(--texto-tenue)] transition-colors hover:text-[var(--acento-fuerte)]"
          >
            <MessageCircle className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            {t.panel.verificarConChat}
          </Link>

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
                  {/* "en este periodo" explicito (Semana 23): sin esto, "tu
                      producto mas vendido" al lado de "lleva tiempo sin
                      venderse" (mas abajo) parecia una contradiccion - son
                      dos preguntas distintas (mas vendido EN TOTAL vs. sin
                      ventas EN LO MAS RECIENTE), pero hay que decirlo. */}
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
                  <span>
                    {t.panel.alertaEstancados(estancados.length, estancados[0]?.umbralDias ?? 0)}
                  </span>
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
                    className={`rounded px-2.5 py-1.5 transition-colors sm:px-2 sm:py-0.5 ${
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
                    className={`rounded px-2.5 py-1.5 transition-colors sm:px-2 sm:py-0.5 ${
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
                <AyudaGrafico titulo={t.panel.ayudaHallazgosTitulo} texto={t.panel.ayudaHallazgosTexto} />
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
                <AyudaGrafico titulo={t.panel.ayudaPrediccionesTitulo} texto={t.panel.ayudaPrediccionesTexto} />
              </h2>
              <span className="chip chip-acento">{t.asistente.datosCalculados}</span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {proyeccion && (
                <TarjetaProyeccionIngresos proyeccion={proyeccion} moneda={moneda} />
              )}
              {margenDiverge && proyeccionMargen && (
                <TarjetaProyeccionIngresos
                  proyeccion={proyeccionMargen}
                  moneda={moneda}
                  titulo={t.asistente.prediccionMargenTitulo}
                  pie={t.asistente.prediccionMargenPie}
                />
              )}
              {tarjetasPredicciones.map((h) => (
                <div key={h.titulo} className="tarjeta p-4">
                  <div className="flex items-center gap-2">
                    <Sparkles className="size-4 text-[var(--acento)]" strokeWidth={1.75} aria-hidden="true" />
                    <span className="font-semibold">{h.titulo}</span>
                  </div>
                  <p className="mt-1.5 text-[0.9rem] text-[var(--texto-tenue)]">{h.texto}</p>
                </div>
              ))}
            </div>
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
              <>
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
                      {productosVisibles.map((p) => (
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
                {/* Paginado de a 6 (Semana 19): la tarjeta nunca crece, pero
                    ahora se puede llegar a cualquiera de los N productos que
                    los hallazgos o la alerta de concentracion mencionan -
                    antes esos productos, mas alla del 6to, no se veian en
                    ningun lado de la interfaz. Solo 2 acciones (anterior/
                    siguiente) en vez de numeros de pagina: menos decisiones
                    para elegir con la misma utilidad (ley de Hick). */}
                {totalPaginasProductos > 1 && (
                  <div className="mt-3 flex items-center justify-between border-t border-[var(--borde)] pt-3">
                    <button
                      type="button"
                      onClick={() => setPaginaProductos((p) => Math.max(0, p - 1))}
                      disabled={paginaProductosSegura === 0}
                      className="boton-fantasma inline-flex items-center gap-1 px-2 py-1 text-[0.8rem] disabled:cursor-not-allowed disabled:opacity-40"
                      aria-label={t.panel.paginaAnterior}
                    >
                      <ChevronLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
                      {t.panel.paginaAnterior}
                    </button>
                    <span
                      className="text-[0.78rem] text-[var(--texto-tenue)]"
                      aria-live="polite"
                    >
                      {t.panel.paginaDe(paginaProductosSegura + 1, totalPaginasProductos)}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setPaginaProductos((p) => Math.min(totalPaginasProductos - 1, p + 1))
                      }
                      disabled={paginaProductosSegura >= totalPaginasProductos - 1}
                      className="boton-fantasma inline-flex items-center gap-1 px-2 py-1 text-[0.8rem] disabled:cursor-not-allowed disabled:opacity-40"
                      aria-label={t.panel.paginaSiguiente}
                    >
                      {t.panel.paginaSiguiente}
                      <ChevronRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  </div>
                )}
              </>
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
