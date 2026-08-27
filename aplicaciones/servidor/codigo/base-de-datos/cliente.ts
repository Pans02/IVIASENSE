// Cliente unico de Prisma para toda la aplicacion.
// Se reutiliza la misma instancia (en desarrollo, tsx recarga el modulo, asi
// que se guarda en globalThis para no abrir conexiones de mas).

import { PrismaClient } from "@prisma/client";

const global = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  global.prisma ??
  new PrismaClient({
    log: ["warn", "error"],
  });

if (process.env.ENTORNO !== "produccion") {
  global.prisma = prisma;
}

/** Comprueba que la base de datos responde. */
export async function baseDeDatosViva(): Promise<boolean> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch {
    return false;
  }
}
