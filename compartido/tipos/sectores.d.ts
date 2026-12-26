// Tipos de sectores.js (ver la explicacion alla). Debe coincidir con la
// lista de sectores.js; la prueba sectores.test.ts del servidor lo verifica.

export declare const SECTORES_NEGOCIO: readonly [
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
];

export type SectorNegocio = (typeof SECTORES_NEGOCIO)[number];
