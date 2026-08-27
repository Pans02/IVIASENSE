// Cifrado de contrasenas con Argon2id (el algoritmo recomendado hoy).
// Nunca se guarda la contrasena en claro: solo este hash, que no se puede
// revertir. "verificar" vuelve a calcular y compara en tiempo constante.

import { hash, verify } from "@node-rs/argon2";

// Parametros de coste. Valores razonables para un servidor pequeno.
const opciones = {
  memoryCost: 19456, // 19 MiB
  timeCost: 2,
  parallelism: 1,
} as const;

export function cifrarContrasena(textoPlano: string): Promise<string> {
  return hash(textoPlano, opciones);
}

export async function contrasenaCoincide(
  hashGuardado: string,
  textoPlano: string,
): Promise<boolean> {
  try {
    return await verify(hashGuardado, textoPlano, opciones);
  } catch {
    // Hash con formato invalido u otro fallo: se trata como "no coincide".
    return false;
  }
}
