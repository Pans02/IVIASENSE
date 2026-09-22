-- Ventas agregadas por negocio, producto y dia. Base del indicador de
-- productos mas y menos vendidos (Semana 7). Misma granularidad diaria que
-- vista_ventas_diaria para poder filtrar ambas por el mismo rango de fechas.
--
-- DROP + CREATE en vez de CREATE OR REPLACE: ver 0001_ventas_diaria.sql.
DROP VIEW IF EXISTS analitica.vista_ventas_producto;
CREATE VIEW analitica.vista_ventas_producto AS
SELECT
  fv.id_negocio,
  fv.id_importacion,
  fv.id_producto,
  dp.nombre AS nombre_producto,
  dt.fecha,
  dt.ano,
  dt.mes,
  count(*)::int          AS numero_ventas,
  sum(fv.cantidad)        AS cantidad,
  sum(fv.ingreso)         AS ingresos,
  sum(fv.costo)           AS costos,
  sum(fv.margen)          AS margen
FROM analitica.fact_ventas fv
JOIN analitica.dim_producto dp ON dp.id_producto = fv.id_producto
JOIN analitica.dim_tiempo dt ON dt.id_tiempo = fv.id_tiempo
GROUP BY fv.id_negocio, fv.id_importacion, fv.id_producto, dp.nombre, dt.fecha, dt.ano, dt.mes;
