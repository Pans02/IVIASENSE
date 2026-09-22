-- De que importacion vino cada fila de venta. Null en filas cargadas antes de
-- este cambio. Sin FK a gestion.importaciones a proposito (analitica es
-- derivado, ver decision 0003): solo un id para filtrar/borrar por origen.
ALTER TABLE "analitica"."fact_ventas" ADD COLUMN "id_importacion" TEXT;

CREATE INDEX "fact_ventas_id_importacion_idx" ON "analitica"."fact_ventas"("id_importacion");
