// Tipos de clave.js (ver la explicacion alla).

export type ReglaClave = "largo" | "mayuscula" | "minuscula" | "numero" | "simbolo";

export declare const LARGO_MINIMO_CLAVE: number;
export declare const LARGO_MAXIMO_CLAVE: number;

export declare const REGLAS_CLAVE: readonly {
  readonly id: ReglaClave;
  readonly cumple: (clave: string) => boolean;
}[];

/** Ids de las reglas que la clave NO cumple (lista vacia = clave segura). */
export declare function reglasQueFaltan(clave: string): ReglaClave[];
