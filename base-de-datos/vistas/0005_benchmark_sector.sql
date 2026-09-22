-- Promedios agregados POR RUBRO (sector), para que un negocio se pueda
-- comparar contra "negocios parecidos" sin ver el dato de ninguno en
-- concreto (decision 0005-agentes-de-ia.md, seccion de benchmarking).
--
-- A proposito NO incluye id_negocio en el resultado: la privacidad la
-- garantiza no exponer esa columna, no solo el filtro de "minimo 5" que se
-- aplica despues en la herramienta (herramientas.py).
--
-- DROP + CREATE en vez de CREATE OR REPLACE: ver 0001_ventas_diaria.sql.
DROP VIEW IF EXISTS analitica.vista_benchmark_sector;
CREATE VIEW analitica.vista_benchmark_sector AS
WITH por_negocio AS (
  SELECT
    dn.sector,
    fv.id_negocio,
    sum(fv.ingreso) AS ingresos,
    sum(fv.margen) AS margen
  FROM analitica.fact_ventas fv
  JOIN analitica.dim_negocio dn ON dn.id_negocio = fv.id_negocio
  WHERE dn.sector IS NOT NULL AND dn.sector <> ''
  GROUP BY dn.sector, fv.id_negocio
)
SELECT
  sector,
  count(DISTINCT id_negocio)::int AS numero_negocios,
  avg(margen / NULLIF(ingresos, 0) * 100) AS margen_porcentaje_promedio,
  avg(ingresos) AS ingresos_promedio
FROM por_negocio
WHERE ingresos > 0
GROUP BY sector;
