-- Ventas agregadas por negocio y dia. Base de los indicadores de ingresos,
-- gastos, ganancia/perdida, margenes y tendencias (Semana 7).
--
-- DROP + CREATE en vez de CREATE OR REPLACE: Postgres no permite insertar o
-- reordenar columnas con OR REPLACE, solo agregarlas al final. Como esta
-- vista puede volver a aplicarse (aplicar-vistas.ts la reejecuta), el DROP
-- evita ese limite si mas adelante cambia el orden de las columnas.
DROP VIEW IF EXISTS analitica.vista_ventas_diaria;
CREATE VIEW analitica.vista_ventas_diaria AS
SELECT
  fv.id_negocio,
  fv.id_importacion,
  dt.fecha,
  dt.ano,
  dt.mes,
  dt.trimestre,
  count(*)::int          AS numero_ventas,
  sum(fv.cantidad)        AS cantidad,
  sum(fv.ingreso)         AS ingresos,
  sum(fv.costo)           AS costos,
  sum(fv.margen)          AS margen
FROM analitica.fact_ventas fv
JOIN analitica.dim_tiempo dt ON dt.id_tiempo = fv.id_tiempo
GROUP BY fv.id_negocio, fv.id_importacion, dt.fecha, dt.ano, dt.mes, dt.trimestre;
