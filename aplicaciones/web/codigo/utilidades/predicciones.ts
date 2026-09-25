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

/** Proyeccion del proximo mes a partir de la serie mensual de ingresos ya
 * cargada en el Panel (PuntoTendencia[], la misma del grafico "Ingresos por
 * mes"). Null si no hay suficiente historial para que la proyeccion
 * signifique algo. */
export function proyectarProximoMes(
  tendencia: readonly PuntoTendencia[],
): ProyeccionIngresos | null {
  if (tendencia.length < MESES_MINIMOS_PROYECCION) return null;

  const recientes = tendencia.slice(-MESES_PARA_PROMEDIO);
  const crecimientos: number[] = [];
  for (let i = 1; i < recientes.length; i++) {
    const anterior = recientes[i - 1]!.ingresos;
    const actual = recientes[i]!.ingresos;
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

  const ultimo = recientes[recientes.length - 1]!.ingresos;
  return {
    probable: Math.max(0, ultimo * (1 + crecimientoPromedio)),
    optimista: Math.max(0, ultimo * (1 + crecimientoPromedio + variacion)),
    conservador: Math.max(0, ultimo * (1 + crecimientoPromedio - variacion)),
    crecimientoPromedio,
  };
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
