// Lista cerrada de sectores del negocio (Semana 17 del rediseno).
//
// Es JavaScript plano, y no TypeScript como el resto del paquete, porque es
// el unico VALOR que el servidor usa en tiempo de ejecucion (el resto son
// solo tipos, que desaparecen al compilar). En Vercel la funcion del
// servidor no compila los .ts que viven dentro de node_modules, asi que este
// valor tiene que existir ya como .js. Sus tipos estan en sectores.d.ts:
// si se cambia la lista aca, hay que cambiarla tambien alla (una prueba del
// servidor comprueba que coincidan).
//
// Es una lista cerrada a proposito (a diferencia de "rubro"): este campo
// alimenta el benchmarking entre negocios (`comparar_sector`, decision
// 0005), que agrupa por coincidencia exacta de texto - con texto libre,
// "Comercio" y "comercio " nunca se agrupaban. Sin opcion "Otro": un cajon
// de sastre mezclaria negocios sin nada en comun y le quitaria sentido a la
// comparacion.

export const SECTORES_NEGOCIO = Object.freeze([
  "Comercio",
  "Alimentacion y gastronomia",
  "Servicios profesionales",
  "Salud y bienestar",
  "Educacion",
  "Tecnologia",
  "Construccion y ferreteria",
  "Manufactura e industria",
  "Turismo y hoteleria",
  "Transporte y logistica",
  "Agricultura y agroindustria",
]);
