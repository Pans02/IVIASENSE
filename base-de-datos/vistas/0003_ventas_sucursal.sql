-- Ventas agregadas por negocio, sucursal y dia. Solo incluye filas que
-- traian sucursal identificada (join normal, no left): un negocio de un solo
-- local simplemente no genera filas aca, y el indicador "ventas_sucursal" no
-- se muestra si no hay mas de una sucursal cargada.
--
-- DROP + CREATE en vez de CREATE OR REPLACE: ver 0001_ventas_diaria.sql.
DROP VIEW IF EXISTS analitica.vista_ventas_sucursal;
CREATE VIEW analitica.vista_ventas_sucursal AS
SELECT
  fv.id_negocio,
  fv.id_importacion,
  fv.id_sucursal,
  ds.nombre AS nombre_sucursal,
  dt.fecha,
  dt.ano,
  dt.mes,
  count(*)::int          AS numero_ventas,
  sum(fv.cantidad)        AS cantidad,
  sum(fv.ingreso)         AS ingresos,
  sum(fv.costo)           AS costos,
  sum(fv.margen)          AS margen
FROM analitica.fact_ventas fv
JOIN analitica.dim_sucursal ds ON ds.id_sucursal = fv.id_sucursal
JOIN analitica.dim_tiempo dt ON dt.id_tiempo = fv.id_tiempo
GROUP BY fv.id_negocio, fv.id_importacion, fv.id_sucursal, ds.nombre, dt.fecha, dt.ano, dt.mes;
