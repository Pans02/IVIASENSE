-- Marca si el ETL ya cargo la importacion al modelo analitico.
ALTER TABLE "gestion"."importaciones" ADD COLUMN "procesado" BOOLEAN NOT NULL DEFAULT false;
