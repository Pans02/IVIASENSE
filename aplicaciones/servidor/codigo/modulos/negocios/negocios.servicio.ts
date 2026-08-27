// Logica de negocios y de sus miembros.
// El aislamiento entre negocios lo garantizan los middlewares (contextoNegocio):
// aqui siempre se recibe un idNegocio ya comprobado.

import type { RolNegocio } from "@prisma/client";
import type {
  MiembroNegocio,
  NegocioConRol,
} from "@iviasense/tipos";
import { prisma } from "../../base-de-datos/cliente.js";
import {
  ErrorConflicto,
  ErrorNoEncontrado,
} from "../../comun/errores.js";

/** Negocios a los que una persona tiene acceso, con su rol. */
export async function listarNegociosDe(
  idUsuario: string,
): Promise<NegocioConRol[]> {
  const filas = await prisma.usuarioNegocio.findMany({
    where: { idUsuario },
    include: { negocio: true },
    orderBy: { fechaAsignacion: "asc" },
  });

  return filas.map((f) => ({
    id: f.negocio.id,
    nombre: f.negocio.nombre,
    sector: f.negocio.sector,
    descripcion: f.negocio.descripcion,
    rolEnNegocio: f.rolNegocio,
  }));
}

/** Crea un negocio y deja a quien lo crea como administrador. */
export async function crearNegocio(
  idUsuario: string,
  datos: { nombre: string; sector?: string; descripcion?: string },
): Promise<NegocioConRol> {
  const negocio = await prisma.$transaction(async (tx) => {
    const creado = await tx.negocio.create({
      data: {
        nombre: datos.nombre,
        sector: datos.sector,
        descripcion: datos.descripcion,
      },
    });

    await tx.usuarioNegocio.create({
      data: {
        idUsuario,
        idNegocio: creado.id,
        rolNegocio: "administrador",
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

  return {
    id: negocio.id,
    nombre: negocio.nombre,
    sector: negocio.sector,
    descripcion: negocio.descripcion,
    rolEnNegocio: "administrador",
  };
}

export async function obtenerNegocio(
  idNegocio: string,
  rolEnNegocio: RolNegocio,
): Promise<NegocioConRol> {
  const negocio = await prisma.negocio.findUnique({ where: { id: idNegocio } });
  if (!negocio) throw new ErrorNoEncontrado("Negocio no encontrado");

  return {
    id: negocio.id,
    nombre: negocio.nombre,
    sector: negocio.sector,
    descripcion: negocio.descripcion,
    rolEnNegocio,
  };
}

export async function actualizarNegocio(
  idNegocio: string,
  cambios: {
    nombre?: string;
    sector?: string | null;
    descripcion?: string | null;
    configuracion?: Record<string, unknown>;
  },
): Promise<NegocioConRol> {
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
  await prisma.dimNegocio.update({
    where: { idNegocio },
    data: { nombre: negocio.nombre, sector: negocio.sector },
  }).catch(() => undefined);

  const acceso = await prisma.usuarioNegocio.findFirst({
    where: { idNegocio },
    select: { rolNegocio: true },
  });

  return {
    id: negocio.id,
    nombre: negocio.nombre,
    sector: negocio.sector,
    descripcion: negocio.descripcion,
    rolEnNegocio: acceso?.rolNegocio ?? "consulta",
  };
}

// --- Miembros -----------------------------------------------------------

export async function listarMiembros(
  idNegocio: string,
): Promise<MiembroNegocio[]> {
  const filas = await prisma.usuarioNegocio.findMany({
    where: { idNegocio },
    include: { usuario: { select: { id: true, nombre: true, correo: true } } },
    orderBy: { fechaAsignacion: "asc" },
  });

  return filas.map((f) => ({
    idUsuario: f.usuario.id,
    nombre: f.usuario.nombre,
    correo: f.usuario.correo,
    rolEnNegocio: f.rolNegocio,
    fechaAsignacion: f.fechaAsignacion.toISOString(),
  }));
}

async function contarAdministradores(idNegocio: string): Promise<number> {
  return prisma.usuarioNegocio.count({
    where: { idNegocio, rolNegocio: "administrador" },
  });
}

/** Da acceso a un negocio a una persona ya registrada, por su correo. */
export async function agregarMiembro(
  idNegocio: string,
  correo: string,
  rol: RolNegocio,
): Promise<MiembroNegocio> {
  const usuario = await prisma.usuario.findUnique({ where: { correo } });
  if (!usuario) {
    throw new ErrorNoEncontrado(
      "No hay ninguna cuenta con ese correo. Pide a la persona que se registre primero.",
    );
  }

  const yaEs = await prisma.usuarioNegocio.findUnique({
    where: {
      idUsuario_idNegocio: { idUsuario: usuario.id, idNegocio },
    },
  });
  if (yaEs) throw new ErrorConflicto("Esa persona ya tiene acceso al negocio");

  const fila = await prisma.usuarioNegocio.create({
    data: { idUsuario: usuario.id, idNegocio, rolNegocio: rol },
  });

  return {
    idUsuario: usuario.id,
    nombre: usuario.nombre,
    correo: usuario.correo,
    rolEnNegocio: fila.rolNegocio,
    fechaAsignacion: fila.fechaAsignacion.toISOString(),
  };
}

export async function cambiarRolMiembro(
  idNegocio: string,
  idUsuario: string,
  rol: RolNegocio,
): Promise<MiembroNegocio> {
  const actual = await prisma.usuarioNegocio.findUnique({
    where: { idUsuario_idNegocio: { idUsuario, idNegocio } },
    include: { usuario: { select: { id: true, nombre: true, correo: true } } },
  });
  if (!actual) throw new ErrorNoEncontrado("Esa persona no es del negocio");

  // No dejar al negocio sin ningun administrador.
  if (
    actual.rolNegocio === "administrador" &&
    rol !== "administrador" &&
    (await contarAdministradores(idNegocio)) <= 1
  ) {
    throw new ErrorConflicto("El negocio necesita al menos un administrador");
  }

  const fila = await prisma.usuarioNegocio.update({
    where: { idUsuario_idNegocio: { idUsuario, idNegocio } },
    data: { rolNegocio: rol },
  });

  return {
    idUsuario: actual.usuario.id,
    nombre: actual.usuario.nombre,
    correo: actual.usuario.correo,
    rolEnNegocio: fila.rolNegocio,
    fechaAsignacion: fila.fechaAsignacion.toISOString(),
  };
}

export async function quitarMiembro(
  idNegocio: string,
  idUsuario: string,
): Promise<void> {
  const actual = await prisma.usuarioNegocio.findUnique({
    where: { idUsuario_idNegocio: { idUsuario, idNegocio } },
  });
  if (!actual) throw new ErrorNoEncontrado("Esa persona no es del negocio");

  if (
    actual.rolNegocio === "administrador" &&
    (await contarAdministradores(idNegocio)) <= 1
  ) {
    throw new ErrorConflicto(
      "No puedes quitar al unico administrador del negocio",
    );
  }

  await prisma.usuarioNegocio.delete({
    where: { idUsuario_idNegocio: { idUsuario, idNegocio } },
  });
}
