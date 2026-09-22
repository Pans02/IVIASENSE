// Logica de negocios. Cada negocio pertenece a una sola persona (su dueño).
// El aislamiento lo garantiza el middleware "negocioPropio": aqui siempre se
// recibe un idNegocio que ya se comprobo que es del usuario.

import type { Prisma } from "@prisma/client";
import type { DatosNegocio, NegocioResumen } from "@iviasense/tipos";
import { prisma } from "../../base-de-datos/cliente.js";
import { ErrorNoEncontrado } from "../../comun/errores.js";
import { borrarCarpetaNegocio } from "../importaciones/almacenamiento.js";

type FilaNegocio = {
  id: string;
  nombre: string;
  sector: string | null;
  area: string | null;
  tamano: string | null;
  region: string | null;
  comuna: string | null;
  anioInicio: number | null;
  moneda: string;
  descripcion: string | null;
};

function aResumen(n: FilaNegocio): NegocioResumen {
  return {
    id: n.id,
    nombre: n.nombre,
    sector: n.sector,
    area: n.area,
    tamano: n.tamano,
    region: n.region,
    comuna: n.comuna,
    anioInicio: n.anioInicio,
    moneda: n.moneda,
    descripcion: n.descripcion,
  };
}

/** Negocios de una persona (los que ha creado). */
export async function listarNegociosDe(
  idUsuario: string,
): Promise<NegocioResumen[]> {
  const negocios = await prisma.negocio.findMany({
    where: { idPropietario: idUsuario },
    orderBy: { fechaCreacion: "asc" },
  });
  return negocios.map(aResumen);
}

function inicioComoFecha(anio: number | null): Date | null {
  return anio ? new Date(Date.UTC(anio, 0, 1)) : null;
}

/** Crea un negocio a nombre de la persona que lo pide. */
export async function crearNegocio(
  idUsuario: string,
  datos: DatosNegocio,
): Promise<NegocioResumen> {
  const negocio = await prisma.$transaction(async (tx) => {
    const creado = await tx.negocio.create({
      data: {
        idPropietario: idUsuario,
        nombre: datos.nombre,
        sector: datos.sector,
        area: datos.area,
        tamano: datos.tamano,
        region: datos.region,
        comuna: datos.comuna,
        anioInicio: datos.anioInicio,
        moneda: datos.moneda ?? "CLP",
        descripcion: datos.descripcion,
      },
    });

    // Copia en el modelo analitico (lo usa el panel y las predicciones).
    await tx.dimNegocio.create({
      data: {
        idNegocio: creado.id,
        nombre: creado.nombre,
        sector: creado.sector,
        region: creado.region,
        tamano: creado.tamano,
        fechaInicio: inicioComoFecha(creado.anioInicio),
        estado: creado.estado,
      },
    });

    return creado;
  });

  return aResumen(negocio);
}

export async function obtenerNegocio(
  idNegocio: string,
): Promise<NegocioResumen> {
  const negocio = await prisma.negocio.findUnique({ where: { id: idNegocio } });
  if (!negocio) throw new ErrorNoEncontrado("Negocio no encontrado");
  return aResumen(negocio);
}

export async function actualizarNegocio(
  idNegocio: string,
  cambios: Partial<Record<keyof FilaNegocio, unknown>> & {
    configuracion?: Record<string, unknown>;
  },
): Promise<NegocioResumen> {
  const negocio = await prisma.negocio.update({
    where: { id: idNegocio },
    data: {
      nombre: cambios.nombre as string | undefined,
      sector: cambios.sector as string | null | undefined,
      area: cambios.area as string | null | undefined,
      tamano: cambios.tamano as string | null | undefined,
      region: cambios.region as string | null | undefined,
      comuna: cambios.comuna as string | null | undefined,
      anioInicio: cambios.anioInicio as number | null | undefined,
      moneda: cambios.moneda as string | undefined,
      descripcion: cambios.descripcion as string | null | undefined,
      configuracion: cambios.configuracion as Prisma.InputJsonValue | undefined,
    },
  });

  // Mantiene la copia analitica al dia.
  await prisma.dimNegocio
    .update({
      where: { idNegocio },
      data: {
        nombre: negocio.nombre,
        sector: negocio.sector,
        region: negocio.region,
        tamano: negocio.tamano,
        fechaInicio: inicioComoFecha(negocio.anioInicio),
      },
    })
    .catch(() => undefined);

  return aResumen(negocio);
}

/** Borra un negocio y todo lo que cuelga de el (datos y archivos en disco). */
export async function eliminarNegocio(idNegocio: string): Promise<void> {
  await prisma.$transaction([
    prisma.factVenta.deleteMany({ where: { idNegocio } }),
    prisma.dimProducto.deleteMany({ where: { idNegocio } }),
    prisma.dimNegocio.deleteMany({ where: { idNegocio } }),
    // Cascada (schema.prisma): borra archivos, importaciones y datos_en_bruto.
    prisma.negocio.delete({ where: { id: idNegocio } }),
  ]);

  await borrarCarpetaNegocio(idNegocio).catch(() => undefined);
}
