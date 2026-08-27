// Logica de negocios. Cada negocio pertenece a una sola persona (su dueño).
// El aislamiento lo garantiza el middleware "negocioPropio": aqui siempre se
// recibe un idNegocio que ya se comprobo que es del usuario.

import type { NegocioResumen } from "@iviasense/tipos";
import { prisma } from "../../base-de-datos/cliente.js";
import { ErrorNoEncontrado } from "../../comun/errores.js";

function aResumen(n: {
  id: string;
  nombre: string;
  sector: string | null;
  descripcion: string | null;
}): NegocioResumen {
  return {
    id: n.id,
    nombre: n.nombre,
    sector: n.sector,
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

/** Crea un negocio a nombre de la persona que lo pide. */
export async function crearNegocio(
  idUsuario: string,
  datos: { nombre: string; sector?: string; descripcion?: string },
): Promise<NegocioResumen> {
  const negocio = await prisma.$transaction(async (tx) => {
    const creado = await tx.negocio.create({
      data: {
        idPropietario: idUsuario,
        nombre: datos.nombre,
        sector: datos.sector,
        descripcion: datos.descripcion,
      },
    });

    // Copia en el modelo analitico (lo usa el panel del Mes 2).
    await tx.dimNegocio.create({
      data: {
        idNegocio: creado.id,
        nombre: creado.nombre,
        sector: creado.sector,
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
  cambios: {
    nombre?: string;
    sector?: string | null;
    descripcion?: string | null;
    configuracion?: Record<string, unknown>;
  },
): Promise<NegocioResumen> {
  const negocio = await prisma.negocio.update({
    where: { id: idNegocio },
    data: {
      nombre: cambios.nombre,
      sector: cambios.sector,
      descripcion: cambios.descripcion,
      configuracion: cambios.configuracion as never,
    },
  });

  // Mantiene la copia analitica al dia.
  await prisma.dimNegocio
    .update({
      where: { idNegocio },
      data: { nombre: negocio.nombre, sector: negocio.sector },
    })
    .catch(() => undefined);

  return aResumen(negocio);
}

/** Borra un negocio y todo lo que cuelga de el. */
export async function eliminarNegocio(idNegocio: string): Promise<void> {
  await prisma.$transaction([
    prisma.factVenta.deleteMany({ where: { idNegocio } }),
    prisma.dimProducto.deleteMany({ where: { idNegocio } }),
    prisma.dimNegocio.deleteMany({ where: { idNegocio } }),
    prisma.negocio.delete({ where: { id: idNegocio } }),
  ]);
}
