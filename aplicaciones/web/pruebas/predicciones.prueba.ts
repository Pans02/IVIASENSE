import { describe, expect, it } from "vitest";
import type { ProductoEstancado, ProductoIndicador, PuntoTendencia } from "@iviasense/tipos";
import {
  calcularTendenciaProductos,
  diasDestacados,
  estancadosSinDuplicar,
  proyectarMargenProximoMes,
  proyectarProximoMes,
  riesgoConcentracionProducto,
} from "../codigo/utilidades/predicciones";

function mesFalso(
  ano: number,
  mes: number,
  ingresos: number,
  margen: number = ingresos,
): PuntoTendencia {
  return { ano, mes, ingresos, costos: 0, margen, cantidad: 0, numeroVentas: 0 };
}

function productoFalso(nombre: string, cantidad: number): ProductoIndicador {
  return { idProducto: nombre, nombre, cantidad, ingresos: 0, margen: 0, margenUnitario: 0 };
}

describe("proyectarProximoMes", () => {
  it("no proyecta con menos de 2 meses de historial", () => {
    expect(proyectarProximoMes([])).toBeNull();
    expect(proyectarProximoMes([mesFalso(2026, 1, 1000)])).toBeNull();
  });

  it("proyecta un crecimiento parejo hacia adelante", () => {
    const tendencia = [
      mesFalso(2026, 1, 1000),
      mesFalso(2026, 2, 1100),
      mesFalso(2026, 3, 1210),
    ];
    const p = proyectarProximoMes(tendencia);
    expect(p).not.toBeNull();
    // Crecimiento constante del 10% mes a mes: el probable deberia rondar 1331.
    expect(p!.crecimientoPromedio).toBeCloseTo(0.1, 2);
    expect(p!.probable).toBeCloseTo(1331, 0);
    // El optimista siempre es mayor o igual al probable, y el conservador menor o igual.
    expect(p!.optimista).toBeGreaterThanOrEqual(p!.probable);
    expect(p!.conservador).toBeLessThanOrEqual(p!.probable);
  });

  it("nunca proyecta un monto negativo aunque la caida sea fuerte", () => {
    const tendencia = [
      mesFalso(2026, 1, 1000),
      mesFalso(2026, 2, 100),
    ];
    const p = proyectarProximoMes(tendencia);
    expect(p).not.toBeNull();
    expect(p!.conservador).toBeGreaterThanOrEqual(0);
  });
});

describe("calcularTendenciaProductos", () => {
  it("detecta un producto en alza y uno en baja por encima del umbral", () => {
    const actuales = [productoFalso("Cafe", 100), productoFalso("Te", 20)];
    const anteriores = [productoFalso("Cafe", 50), productoFalso("Te", 40)];
    const { subiendo, bajando } = calcularTendenciaProductos(actuales, anteriores);
    expect(subiendo.map((p) => p.nombre)).toContain("Cafe");
    expect(bajando.map((p) => p.nombre)).toContain("Te");
  });

  it("ignora productos de muy poco volumen (ruido, no tendencia)", () => {
    // Pasar de 1 a 2 unidades es un cambio enorme en %, pero ambos numeros
    // estan por debajo del minimo de volumen exigido - no es una tendencia.
    const actuales = [productoFalso("Rareza", 2)];
    const anteriores = [productoFalso("Rareza", 1)];
    const { subiendo } = calcularTendenciaProductos(actuales, anteriores);
    expect(subiendo).toHaveLength(0);
  });

  it("ignora variaciones chicas, por debajo del umbral", () => {
    const actuales = [productoFalso("Pan", 105)];
    const anteriores = [productoFalso("Pan", 100)];
    const { subiendo, bajando } = calcularTendenciaProductos(actuales, anteriores);
    expect(subiendo).toHaveLength(0);
    expect(bajando).toHaveLength(0);
  });

  it("marca como 'nuevo en tendencia' un producto que antes casi no se vendia", () => {
    // Sin este flag, el % de crecimiento (desde una base casi cero) da un
    // numero absurdo como "+6000%", que no describe nada real.
    const actuales = [productoFalso("Nuevo", 200)];
    const anteriores = [productoFalso("Nuevo", 1)];
    const { subiendo } = calcularTendenciaProductos(actuales, anteriores);
    expect(subiendo[0]?.esNuevoEnTendencia).toBe(true);
  });

  it("no marca como nuevo un producto con volumen anterior real", () => {
    const actuales = [productoFalso("Cafe", 100)];
    const anteriores = [productoFalso("Cafe", 50)];
    const { subiendo } = calcularTendenciaProductos(actuales, anteriores);
    expect(subiendo[0]?.esNuevoEnTendencia).toBe(false);
  });

  it("no devuelve mas de 2 productos por lado", () => {
    const actuales = [
      productoFalso("A", 100),
      productoFalso("B", 90),
      productoFalso("C", 80),
    ];
    const anteriores = [
      productoFalso("A", 10),
      productoFalso("B", 10),
      productoFalso("C", 10),
    ];
    const { subiendo } = calcularTendenciaProductos(actuales, anteriores);
    expect(subiendo.length).toBeLessThanOrEqual(2);
  });
});

describe("estancadosSinDuplicar", () => {
  it("saca los productos que ya aparecen en la lista de bajando", () => {
    const estancados: ProductoEstancado[] = [
      { idProducto: "1", nombre: "Cafe", ultimaVenta: "2026-01-01", diasSinVenta: 40, umbralDias: 14, cantidadHistorica: 10 },
      { idProducto: "2", nombre: "Te", ultimaVenta: "2026-01-01", diasSinVenta: 50, umbralDias: 14, cantidadHistorica: 5 },
    ];
    const bajando = [
      { nombre: "Cafe", cantidadActual: 1, cantidadAnterior: 10, variacionPct: -90, esNuevoEnTendencia: false },
    ];
    const resultado = estancadosSinDuplicar(estancados, bajando);
    expect(resultado.map((e) => e.nombre)).toEqual(["Te"]);
  });
});

describe("proyectarMargenProximoMes", () => {
  it("proyecta el margen igual que los ingresos cuando crecen parejo", () => {
    const tendencia = [
      mesFalso(2026, 1, 1000, 400),
      mesFalso(2026, 2, 1100, 440),
      mesFalso(2026, 3, 1210, 484),
    ];
    const p = proyectarMargenProximoMes(tendencia);
    expect(p).not.toBeNull();
    expect(p!.crecimientoPromedio).toBeCloseTo(0.1, 2);
  });

  it("null con menos de 2 meses, igual que la proyeccion de ingresos", () => {
    expect(proyectarMargenProximoMes([mesFalso(2026, 1, 1000, 400)])).toBeNull();
  });
});

describe("diasDestacados", () => {
  it("destaca el dia mas fuerte y el mas flojo cuando de verdad se distinguen", () => {
    const dias = [
      { dow: 0, ingresos: 100 },
      { dow: 1, ingresos: 500 }, // muy por sobre el promedio
      { dow: 2, ingresos: 90 },
      { dow: 3, ingresos: 95 },
      { dow: 4, ingresos: 20 }, // muy por debajo del promedio
      { dow: 5, ingresos: 100 },
      { dow: 6, ingresos: 100 },
    ];
    const { fuerte, debil } = diasDestacados(dias);
    expect(fuerte?.dow).toBe(1);
    expect(debil?.dow).toBe(4);
  });

  it("no destaca nada si la semana viene pareja", () => {
    const dias = Array.from({ length: 7 }, (_, dow) => ({ dow, ingresos: 100 }));
    const { fuerte, debil } = diasDestacados(dias);
    expect(fuerte).toBeNull();
    expect(debil).toBeNull();
  });

  it("no destaca nada con muy pocos dias con ventas (poca muestra)", () => {
    const dias = [
      { dow: 0, ingresos: 500 },
      { dow: 1, ingresos: 0 },
      { dow: 2, ingresos: 0 },
      { dow: 3, ingresos: 0 },
      { dow: 4, ingresos: 0 },
      { dow: 5, ingresos: 0 },
      { dow: 6, ingresos: 0 },
    ];
    const { fuerte, debil } = diasDestacados(dias);
    expect(fuerte).toBeNull();
    expect(debil).toBeNull();
  });
});

describe("riesgoConcentracionProducto", () => {
  it("avisa cuando un solo producto pasa el umbral de dependencia", () => {
    const riesgo = riesgoConcentracionProducto({ nombre: "Pan", ingresos: 400 }, 1000);
    expect(riesgo).not.toBeNull();
    expect(riesgo!.nombreProducto).toBe("Pan");
    expect(riesgo!.porcentaje).toBeCloseTo(40, 0);
  });

  it("no avisa si ningun producto concentra demasiado", () => {
    const riesgo = riesgoConcentracionProducto({ nombre: "Pan", ingresos: 100 }, 1000);
    expect(riesgo).toBeNull();
  });

  it("no avisa sin productos o sin ingresos", () => {
    expect(riesgoConcentracionProducto(undefined, 1000)).toBeNull();
    expect(riesgoConcentracionProducto({ nombre: "Pan", ingresos: 400 }, 0)).toBeNull();
  });
});
