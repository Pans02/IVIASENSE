// Reglas de una contraseña segura, compartidas por el servidor (que las exige)
// y la web (que las muestra mientras la persona escribe, para que sepa que le
// falta antes de enviar).
//
// JavaScript plano por la misma razon que sectores.js: el servidor las usa en
// tiempo de ejecucion, y en Vercel no se compilan los .ts de node_modules.
// Sus tipos estan en clave.d.ts.
//
// Se exigen al crear la cuenta y al cambiar la contraseña, no al iniciar
// sesion: una cuenta creada antes de estas reglas puede seguir entrando.

export const LARGO_MINIMO_CLAVE = 10;
export const LARGO_MAXIMO_CLAVE = 200;

export const REGLAS_CLAVE = Object.freeze([
  Object.freeze({ id: "largo", cumple: (c) => c.length >= LARGO_MINIMO_CLAVE }),
  Object.freeze({ id: "mayuscula", cumple: (c) => /\p{Lu}/u.test(c) }),
  Object.freeze({ id: "minuscula", cumple: (c) => /\p{Ll}/u.test(c) }),
  Object.freeze({ id: "numero", cumple: (c) => /\d/.test(c) }),
  Object.freeze({ id: "simbolo", cumple: (c) => /[^\p{L}\d\s]/u.test(c) }),
]);

/** Ids de las reglas que la clave NO cumple (lista vacia = clave segura). */
export function reglasQueFaltan(clave) {
  return REGLAS_CLAVE.filter((regla) => !regla.cumple(clave)).map((regla) => regla.id);
}
