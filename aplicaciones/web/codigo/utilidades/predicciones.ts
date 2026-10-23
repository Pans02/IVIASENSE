// Predicciones reales, calculadas a partir de los propios datos del negocio
// (Semana 18): antes esta seccion mostraba 3 tarjetas de texto fijo, siempre
// iguales para cualquier negocio - el usuario senalo, con razon, que eso no
// eran predicciones de verdad. Aca no hay IA ni texto inventado: son numeros
// que salen de comparar periodos reales (mismo criterio que "Delta" en
// Panel.tsx para los KPIs), asi que si no hay suficientes datos, se dice con
// honestidad en vez de mostrar un numero de relleno.

import type { ProductoEstancado, ProductoIndicador, PuntoTendencia } from "@iviasense/tipos";

export interface ProyeccionIngresos {
  probable: number;
  optimista: number;
  conservador: number;
  /** Fraccion (0.08 = +8%) del crecimiento promedio mes a mes detectado. */
  crecimientoPromedio: number;
}

const MESES_MINIMOS_PROYECCION = 2;
const VARIACION_MINIMA = 0.05;
const VARIACION_MAXIMA = 0.25;
// Cuantos meses recientes entran en el promedio de crecimiento: ni todo el
// historico (una racha vieja ya no describe el momento actual del negocio)
// ni solo el ultimo mes (un solo salto raro no es una tendencia).
const MESES_PARA_PROMEDIO = 5;

/** Misma logica de proyeccion (promedio de crecimiento + banda segun que tan
 * pareja viene la variacion), aplicada a cualquier serie mensual - ingresos
 * o margen, seleccionados con `valor`. Evita duplicar la formula dos veces. */
function proyectarSerie(
  tendencia: readonly PuntoTendencia[],
  valor: (p: PuntoTendencia) => number,
): ProyeccionIngresos | null {
  if (tendencia.length < MESES_MINIMOS_PROYECCION) return null;

  const recientes = tendencia.slice(-MESES_PARA_PROMEDIO);
  const crecimientos: number[] = [];
  for (let i = 1; i < recientes.length; i++) {
    const anterior = valor(recientes[i - 1]!);
    const actual = valor(recientes[i]!);
    if (anterior > 0) crecimientos.push((actual - anterior) / anterior);
  }
  if (crecimientos.length === 0) return null;

  const crecimientoPromedio =
    crecimientos.reduce((a, b) => a + b, 0) / crecimientos.length;
  // El ancho de la banda optimista/conservadora refleja que tan pareja (o
  // no) viene siendo la variacion real: un negocio estable da un rango
  // angosto, uno con meses muy distintos entre si da un rango mas ancho.
  const variacion =
    crecimientos.length > 1
      ? Math.min(
          VARIACION_MAXIMA,
          Math.max(
            VARIACION_MINIMA,
            (Math.max(...crecimientos) - Math.min(...crecimientos)) / 2,
          ),
        )
      : VARIACION_MINIMA;

  const ultimo = valor(recientes[recientes.length - 1]!);
  return {
    probable: Math.max(0, ultimo * (1 + crecimientoPromedio)),
    optimista: Math.max(0, ultimo * (1 + crecimientoPromedio + variacion)),
    conservador: Math.max(0, ultimo * (1 + crecimientoPromedio - variacion)),
    crecimientoPromedio,
  };
}

/** Proyeccion del proximo mes a partir de la serie mensual de ingresos ya
 * cargada en el Panel (PuntoTendencia[], la misma del grafico "Ingresos por
 * mes"). Null si no hay suficiente historial para que la proyeccion
 * signifique algo. */
export function proyectarProximoMes(
  tendencia: readonly PuntoTendencia[],
): ProyeccionIngresos | null {
  return proyectarSerie(tendencia, (p) => p.ingresos);
}

/** Misma proyeccion, pero sobre el margen mensual en vez del ingreso (Semana
 * 20): un negocio puede estar vendiendo mas cada mes y aun asi ganando menos
 * por venta (costos que suben mas rapido que el precio) - eso no se nota
 * mirando solo la proyeccion de ingresos. Se muestra como tarjeta aparte
 * unicamente cuando su ritmo de crecimiento difiere bastante del de
 * ingresos (ver DIVERGENCIA_MARGEN_INGRESOS en Panel.tsx): si van a la par,
 * mostrar las dos por separado es ruido, no informacion nueva. */
export function proyectarMargenProximoMes(
  tendencia: readonly PuntoTendencia[],
): ProyeccionIngresos | null {
  return proyectarSerie(tendencia, (p) => p.margen);
}

export interface CambioProducto {
  nombre: string;
  cantidadActual: number;
  cantidadAnterior: number;
  /** Porcentaje de variacion (puede ser negativo). */
  variacionPct: number;
  /** true si antes practicamente no tenia ventas: el % sale enorme (ej.
   * +6000%) por dividir contra una base casi cero, y ese numero no describe
   * nada real - mejor decir "es nuevo en tendencia" que un porcentaje
   * absurdo que le resta credibilidad a toda la prediccion. */
  esNuevoEnTendencia: boolean;
}

// Un producto con muy poco volumen puede "subir 300%" con pasar de 1 a 4
// unidades - ruido, no una tendencia real. Se exige un minimo en al menos
// uno de los dos periodos, y un cambio de verdad relevante (no un 5% que
// puede ser variacion normal de cualquier semana).
const VOLUMEN_MINIMO_TENDENCIA = 3;
const UMBRAL_TENDENCIA_PCT = 20;
const MAXIMO_PRODUCTOS_POR_LADO = 2;

/** Compara el mismo conjunto de productos en dos periodos (actual vs. el
 * inmediatamente anterior, mismo largo - igual criterio que "resumenAnterior"
 * para los KPIs) y devuelve cuales van claramente al alza o a la baja. */
export function calcularTendenciaProductos(
  actuales: readonly ProductoIndicador[],
  anteriores: readonly ProductoIndicador[],
): { subiendo: CambioProducto[]; bajando: CambioProducto[] } {
  const cantidadAnteriorPorNombre = new Map(
    anteriores.map((p) => [p.nombre, p.cantidad]),
  );
  const cambios: CambioProducto[] = [];
  for (const p of actuales) {
    const cantidadAnterior = cantidadAnteriorPorNombre.get(p.nombre) ?? 0;
    if (
      p.cantidad < VOLUMEN_MINIMO_TENDENCIA &&
      cantidadAnterior < VOLUMEN_MINIMO_TENDENCIA
    ) {
      continue;
    }
    const base = Math.max(cantidadAnterior, VOLUMEN_MINIMO_TENDENCIA);
    const variacionPct = ((p.cantidad - cantidadAnterior) / base) * 100;
    cambios.push({
      nombre: p.nombre,
      cantidadActual: p.cantidad,
      cantidadAnterior,
      variacionPct,
      esNuevoEnTendencia: cantidadAnterior < VOLUMEN_MINIMO_TENDENCIA,
    });
  }

  const subiendo = cambios
    .filter((c) => c.variacionPct >= UMBRAL_TENDENCIA_PCT)
    .sort((a, b) => b.variacionPct - a.variacionPct)
    .slice(0, MAXIMO_PRODUCTOS_POR_LADO);
  const bajando = cambios
    .filter((c) => c.variacionPct <= -UMBRAL_TENDENCIA_PCT)
    .sort((a, b) => a.variacionPct - b.variacionPct)
    .slice(0, MAXIMO_PRODUCTOS_POR_LADO);

  return { subiendo, bajando };
}

/** Productos estancados que no aparecen ya como "bajando" (evita mostrar el
 * mismo producto dos veces con dos tarjetas distintas). */
export function estancadosSinDuplicar(
  estancados: readonly ProductoEstancado[],
  bajando: readonly CambioProducto[],
): ProductoEstancado[] {
  const nombresBajando = new Set(bajando.map((c) => c.nombre));
  return estancados.filter((e) => !nombresBajando.has(e.nombre));
}

// --- Dias de la semana como prediccion accionable (Semana 20) --------------
//
// El grafico "Ingresos por dia de la semana" ya calculaba el mejor y el peor
// dia para dibujar la barra destacada - pero esa misma comparacion, dicha
// como consejo ("prepara stock el lunes", "haz una promocion el martes"), es
// una prediccion tan valida como las de productos. Antes se calculaba sin
// filtro (con cualquier patron minimo ya se destacaba un dia); ahora exige
// que la diferencia contra el promedio sea real, para no convertir en
// "prediccion" lo que es solo ruido de una semana pareja.

const UMBRAL_DIA_FUERTE = 1.15; // 15% o mas sobre el promedio de la semana
const UMBRAL_DIA_DEBIL = 0.7; // 30% o mas bajo el promedio de la semana

/** El dia mas fuerte y el mas flojo de la semana, solo si de verdad se
 * distinguen del resto (no con cualquier variacion minima). `null` en cada
 * uno si no hay una diferencia real que valga la pena destacar. Generico
 * (no exige un campo "etiqueta") para poder reusar tal cual el mismo arreglo
 * que ya arma el grafico de dia de semana en Panel.tsx - el nombre a
 * mostrar (singular/plural, sin abreviar) se resuelve despues, afuera, con
 * el "dow" de la fila ganadora. */
export function diasDestacados<T extends { ingresos: number }>(
  dias: readonly T[],
): { fuerte: T | null; debil: T | null } {
  const conVentas = dias.filter((d) => d.ingresos > 0);
  if (conVentas.length < 3) return { fuerte: null, debil: null };

  const promedio = dias.reduce((acc, d) => acc + d.ingresos, 0) / dias.length;
  if (promedio <= 0) return { fuerte: null, debil: null };

  const max = dias.reduce((m, d) => (d.ingresos > m.ingresos ? d : m), dias[0]!);
  const min = conVentas.reduce((m, d) => (d.ingresos < m.ingresos ? d : m), conVentas[0]!);

  const fuerte = max.ingresos >= promedio * UMBRAL_DIA_FUERTE ? max : null;
  const debil = min.ingresos <= promedio * UMBRAL_DIA_DEBIL && min !== max ? min : null;

  return { fuerte, debil };
}

// --- Riesgo de depender de un solo producto (Semana 20) --------------------

export interface RiesgoConcentracion {
  nombreProducto: string;
  /** 0-100 */
  porcentaje: number;
}

// Si un solo producto genera menos de esto, perderlo no compromete el
// negocio de forma seria - no vale la pena convertirlo en una alerta.
const UMBRAL_DEPENDENCIA_PRODUCTO = 30;

/** Cuanto dependen los ingresos del periodo de un solo producto (el mas
 * vendido). Distinto de "concentracion" (top-N productos vs. el resto): esto
 * mira el caso mas extremo, un unico producto, porque ese es el riesgo que
 * de verdad importa avisar ("si dejas de vender esto, ¿cuanto pierdes?"). */
export function riesgoConcentracionProducto(
  productoTop: { nombre: string; ingresos: number } | undefined,
  ingresosTotales: number,
): RiesgoConcentracion | null {
  if (!productoTop || ingresosTotales <= 0) return null;
  const porcentaje = (productoTop.ingresos / ingresosTotales) * 100;
  if (porcentaje < UMBRAL_DEPENDENCIA_PRODUCTO) return null;
  return { nombreProducto: productoTop.nombre, porcentaje };
}
