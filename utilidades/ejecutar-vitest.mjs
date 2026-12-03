// Lanza Vitest con la carpeta de trabajo normalizada (lo usan el servidor y
// la web: ver "pruebas" en sus package.json).
//
// En Windows la letra de la unidad puede llegar en minuscula ("c:\...") segun
// la terminal, el editor o npm. Vitest entonces carga su propio modulo dos
// veces (una con "c:" y otra con "C:") y TODAS las pruebas fallan con
// "Cannot read properties of undefined (reading 'config')". Arreglarlo dentro
// de vitest.config.ts no alcanza: para entonces Vitest ya se cargo con la ruta
// en minuscula. Por eso se lanza en un proceso nuevo cuya carpeta ya viene con
// la letra en mayuscula. En Linux/Mac no cambia nada.
//
// Uso: node ../../utilidades/ejecutar-vitest.mjs [argumentos de vitest]
// (npm ejecuta el script desde la carpeta de cada aplicacion).

import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const aMayuscula = (ruta) => ruta.replace(/^[a-z]:/, (unidad) => unidad.toUpperCase());

const carpetaAplicacion = aMayuscula(process.cwd());
const require = createRequire(join(carpetaAplicacion, "package.json"));
const vitest = aMayuscula(join(dirname(require.resolve("vitest/package.json")), "vitest.mjs"));

const resultado = spawnSync(process.execPath, [vitest, ...process.argv.slice(2)], {
  cwd: carpetaAplicacion,
  stdio: "inherit",
});
process.exit(resultado.status ?? 1);
