-- Ventas agregadas por negocio, medio de pago y dia. Misma logica que
-- 0003_ventas_sucursal.sql: solo filas con medio de pago identificado.
--
-- DROP + CREATE en vez de CREATE OR REPLACE: ver 0001_ventas_diaria.sql.
DROP VIEW IF EXISTS analitica.vista_ventas_medio_pago;
CREATE VIEW analitica.vista_ventas_medio_pago AS
SELECT
  fv.id_negocio,
  fv.id_importacion,
  fv.id_medio_pago,
  dmp.nombre AS nombre_medio_pago,
  dt.fecha,
  dt.ano,
  dt.mes,
  count(*)::int          AS numero_ventas,
  sum(fv.cantidad)        AS cantidad,
  sum(fv.ingreso)         AS ingresos,
  sum(fv.costo)           AS costos,
  sum(fv.margen)          AS margen
FROM analitica.fact_ventas fv
JOIN analitica.dim_medio_pago dmp ON dmp.id_medio_pago = fv.id_medio_pago
JOIN analitica.dim_tiempo dt ON dt.id_tiempo = fv.id_tiempo
GROUP BY fv.id_negocio, fv.id_importacion, fv.id_medio_pago, dmp.nombre, dt.fecha, dt.ano, dt.mes;
