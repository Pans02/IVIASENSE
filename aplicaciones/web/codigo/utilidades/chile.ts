// Listas de apoyo para los formularios (Chile).

export const REGIONES_CHILE = [
  "Arica y Parinacota",
  "Tarapaca",
  "Antofagasta",
  "Atacama",
  "Coquimbo",
  "Valparaiso",
  "Metropolitana de Santiago",
  "Libertador General Bernardo O'Higgins",
  "Maule",
  "Nuble",
  "Biobio",
  "La Araucania",
  "Los Rios",
  "Los Lagos",
  "Aysen",
  "Magallanes y de la Antartica Chilena",
] as const;

export const TAMANOS_NEGOCIO = [
  { valor: "1-5", texto: "1 a 5 personas" },
  { valor: "6-20", texto: "6 a 20 personas" },
  { valor: "21-50", texto: "21 a 50 personas" },
  { valor: "51+", texto: "Mas de 50 personas" },
] as const;

export const MONEDAS = ["CLP", "USD", "EUR", "UF"] as const;
