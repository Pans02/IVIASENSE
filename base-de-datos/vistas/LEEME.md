# base-de-datos / vistas

Vistas SQL sobre el esquema `analitica` para las consultas del panel
(ingresos por mes, productos más y menos vendidos, márgenes, tendencias, etc.).

Cada vista es un archivo `.sql` numerado. Se aplican después de las migraciones
de Prisma, con `npm run vistas` (ver
`aplicaciones/servidor/prisma/aplicar-vistas.ts`). Usan `CREATE OR REPLACE
VIEW`, así que se pueden volver a aplicar sin problema.

| Archivo | Vista | Grano |
|---|---|---|
| `0001_ventas_diaria.sql` | `analitica.vista_ventas_diaria` | negocio + día |
| `0002_ventas_producto.sql` | `analitica.vista_ventas_producto` | negocio + producto + día |

El catálogo de indicadores (`aplicaciones/servidor/codigo/modulos/indicadores/`,
Semana 7 del Mes 2) consulta estas vistas.
