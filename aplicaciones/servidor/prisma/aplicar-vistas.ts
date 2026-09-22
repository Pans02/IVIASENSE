// Aplica las vistas SQL de analitica/ (base-de-datos/vistas/*.sql).
// Prisma no gestiona estas vistas (decision 0003): son un paso aparte que se
// ejecuta despues de las migraciones. Se puede correr varias veces.
//
// Cada archivo se ejecuta sentencia a sentencia (separadas por ";"):
// $executeRawUnsafe manda el texto como una sola sentencia preparada, y
// Postgres no acepta varias sentencias (p.ej. DROP VIEW; CREATE VIEW;) ahi.
//
// Ejecutar:  npm run vistas --workspace @iviasense/servidor

import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaClient } from "@prisma/client";
import { config as cargarEnv } from "dotenv";

// El archivo .env vive en la raiz del repositorio.
// (prisma -> servidor -> aplicaciones -> raiz)
const aqui = dirname(fileURLToPath(import.meta.url));
cargarEnv({ path: resolve(aqui, "../../../.env") });

const carpetaVistas = resolve(aqui, "../../../base-de-datos/vistas");

const prisma = new PrismaClient();

async function principal(): Promise<void> {
  const archivos = readdirSync(carpetaVistas)
    .filter((nombre) => nombre.endsWith(".sql"))
    .sort();

  for (const nombre of archivos) {
    const sql = readFileSync(join(carpetaVistas, nombre), "utf8");
    const sentencias = sql.split(";").filter((fragmento) => {
      // Se descarta el fragmento solo si NO tiene nada mas que comentarios o
      // espacios (un fragmento puede empezar con un comentario y traer la
      // sentencia real en la linea siguiente; eso si hay que ejecutarlo).
      const sinComentarios = fragmento
        .split("\n")
        .filter((linea) => !linea.trim().startsWith("--"))
        .join("\n");
      return sinComentarios.trim().length > 0;
    });

    for (const sentencia of sentencias) {
      await prisma.$executeRawUnsafe(sentencia);
    }
    console.log(`Vista aplicada: ${nombre}`);
  }

  console.log(`${archivos.length} vista(s) aplicada(s).`);
}

principal()
  .catch((error) => {
    console.error("Error al aplicar las vistas:", error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
