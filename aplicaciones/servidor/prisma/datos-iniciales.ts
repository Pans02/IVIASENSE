// Datos de arranque de la base de datos. Se puede ejecutar varias veces sin
// duplicar nada (usa "upsert" y "skipDuplicates").
//
// Ejecutar:  npm run datos-iniciales --workspace @iviasense/servidor

import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { hash } from "@node-rs/argon2";
import { PrismaClient } from "@prisma/client";
import { config as cargarEnv } from "dotenv";

// El archivo .env vive en la raiz del repositorio.
// (prisma -> servidor -> aplicaciones -> raiz)
const aqui = dirname(fileURLToPath(import.meta.url));
cargarEnv({ path: resolve(aqui, "../../../.env") });

const prisma = new PrismaClient();

// --- Calendario -----------------------------------------------------------

// Rango del calendario de analitica.dim_tiempo: cualquier venta con una
// fecha fuera de estos anios se descarta en el ETL (proceso.py, "fuera de
// calendario"). Se amplio de 2023-2027 a un rango mas holgado (~10 anios
// atras y ~10 adelante desde que se escribio esto) porque un negocio real
// puede traer historicos de mas de 2 anios atras o querer cargar ventas ya
// planificadas a futuro.
const ANIO_DESDE = 2015;
const ANIO_HASTA = 2035;

/** Numero de semana ISO (1..53). */
function semanaIso(fecha: Date): number {
  const d = new Date(
    Date.UTC(fecha.getFullYear(), fecha.getMonth(), fecha.getDate()),
  );
  const dia = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dia);
  const inicioAnio = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d.getTime() - inicioAnio.getTime()) / 86400000 + 1) / 7);
}

async function crearCalendario(): Promise<number> {
  // Comparado contra el total de dias esperado (no solo "> 0"): asi, si el
  // rango de arriba se vuelve a ampliar mas adelante, una base de datos que
  // ya tenia el calendario viejo cargado rellena los dias que faltan en vez
  // de quedarse pegada en el rango anterior (createMany + skipDuplicates
  // mas abajo no duplica los dias que ya existian).
  const totalDiasEsperado =
    Math.round(
      (Date.UTC(ANIO_HASTA, 11, 31) - Date.UTC(ANIO_DESDE, 0, 1)) / 86400000,
    ) + 1;
  const yaHay = await prisma.dimTiempo.count();
  if (yaHay >= totalDiasEsperado) return yaHay;

  const filas: {
    idTiempo: number;
    fecha: Date;
    dia: number;
    mes: number;
    trimestre: number;
    ano: number;
    semana: number;
    esFinDeSemana: boolean;
  }[] = [];

  const cursor = new Date(Date.UTC(ANIO_DESDE, 0, 1));
  const fin = new Date(Date.UTC(ANIO_HASTA, 11, 31));

  while (cursor <= fin) {
    const ano = cursor.getUTCFullYear();
    const mes = cursor.getUTCMonth() + 1;
    const dia = cursor.getUTCDate();
    const diaSemana = cursor.getUTCDay();

    filas.push({
      idTiempo: ano * 10000 + mes * 100 + dia,
      fecha: new Date(cursor),
      dia,
      mes,
      trimestre: Math.floor((mes - 1) / 3) + 1,
      ano,
      semana: semanaIso(cursor),
      esFinDeSemana: diaSemana === 0 || diaSemana === 6,
    });

    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  await prisma.dimTiempo.createMany({ data: filas, skipDuplicates: true });
  return filas.length;
}

// --- Usuario y negocio de ejemplo ---------------------------------------

async function crearEjemplo(): Promise<void> {
  const claveHash = await hash("demo12345");

  const usuario = await prisma.usuario.upsert({
    where: { correo: "demo@iviasense.local" },
    update: {},
    create: {
      nombre: "Usuario de ejemplo",
      correo: "demo@iviasense.local",
      claveHash,
    },
  });

  let negocio = await prisma.negocio.findFirst({
    where: { nombre: "Tienda de ejemplo", idPropietario: usuario.id },
  });
  if (!negocio) {
    negocio = await prisma.negocio.create({
      data: {
        idPropietario: usuario.id,
        nombre: "Tienda de ejemplo",
        sector: "Comercio",
        descripcion: "Negocio de demostracion para probar el panel",
      },
    });
  }

  // Copia del negocio en el modelo analitico.
  await prisma.dimNegocio.upsert({
    where: { idNegocio: negocio.id },
    update: { nombre: negocio.nombre, sector: negocio.sector },
    create: {
      idNegocio: negocio.id,
      nombre: negocio.nombre,
      sector: negocio.sector,
      estado: negocio.estado,
    },
  });

  // Productos y ventas de ejemplo.
  const productos = ["Cafe molido", "Te verde", "Galletas"];
  for (const nombre of productos) {
    await prisma.dimProducto.upsert({
      where: { idNegocio_nombre: { idNegocio: negocio.id, nombre } },
      update: {},
      create: { idNegocio: negocio.id, nombre, categoria: "Abarrotes" },
    });
  }

  const yaHayVentas = await prisma.factVenta.count({
    where: { idNegocio: negocio.id },
  });
  if (yaHayVentas === 0) {
    const dims = await prisma.dimProducto.findMany({
      where: { idNegocio: negocio.id },
    });
    const fechas = [20250106, 20250115, 20250203, 20250218, 20250305];
    for (const idProducto of dims.map((d) => d.idProducto)) {
      for (const idTiempo of fechas) {
        const cantidad = 5 + Math.floor(Math.random() * 20);
        const precio = 3 + Math.floor(Math.random() * 5);
        const ingreso = cantidad * precio;
        const costo = ingreso * 0.6;
        await prisma.factVenta.create({
          data: {
            idTiempo,
            idNegocio: negocio.id,
            idProducto,
            cantidad,
            precioUnitario: precio,
            ingreso,
            costo,
            margen: ingreso - costo,
          },
        });
      }
    }
  }
}

// --- Ejecutar -----------------------------------------------------------

async function principal(): Promise<void> {
  const dias = await crearCalendario();
  console.log(`Datos iniciales listos. Calendario: ${dias} dias.`);

  // El usuario y el negocio de demostracion (con clave conocida) solo se crean
  // fuera de produccion. En un despliegue real no debe existir esa cuenta.
  if (process.env.ENTORNO === "produccion") {
    console.log("ENTORNO=produccion: se omite el usuario de demostracion.");
    return;
  }
  await crearEjemplo();
  console.log("Usuario de ejemplo: demo@iviasense.local / demo12345");
}

principal()
  .catch((error) => {
    console.error("Error al cargar los datos iniciales:", error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
