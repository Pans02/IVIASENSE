// Tipo auxiliar: la misma forma que "es.ts" (claves, funciones, arreglos),
// pero con los literales de texto ensanchados a "string" generico. Asi
// "en.ts" puede escribir sus propios textos en ingles sin que tsc lo rechace
// por no ser el mismo literal que el espanol — pero si le faltara una clave,
// o una funcion tuviera otros parametros, tsc lo marca igual.

import type { es } from "./es";

export type Ancho<T> = T extends string
  ? string
  : T extends (...args: infer A) => string
    ? (...args: A) => string
    : T extends readonly (infer U)[]
      ? readonly Ancho<U>[]
      : T extends object
        ? { [K in keyof T]: Ancho<T[K]> }
        : T;

export type Traducciones = Ancho<typeof es>;
