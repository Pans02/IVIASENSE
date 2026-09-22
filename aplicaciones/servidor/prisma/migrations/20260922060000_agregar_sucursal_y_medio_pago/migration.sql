-- Dos dimensiones nuevas, opcionales y bajo demanda (alta la primera vez que
-- un archivo trae ese dato): sucursal/local del negocio, y medio de pago.
-- Ambas escaladas por negocio (igual que dim_producto), porque cada negocio
-- puede nombrar sus locales o medios de pago distinto.

-- CreateTable
CREATE TABLE "analitica"."dim_sucursal" (
    "id_sucursal" TEXT NOT NULL,
    "id_negocio" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "region" TEXT,
    "comuna" TEXT,

    CONSTRAINT "dim_sucursal_pkey" PRIMARY KEY ("id_sucursal")
);

-- CreateTable
CREATE TABLE "analitica"."dim_medio_pago" (
    "id_medio_pago" TEXT NOT NULL,
    "id_negocio" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,

    CONSTRAINT "dim_medio_pago_pkey" PRIMARY KEY ("id_medio_pago")
);

-- CreateIndex
CREATE INDEX "dim_sucursal_id_negocio_idx" ON "analitica"."dim_sucursal"("id_negocio");

-- CreateIndex
CREATE UNIQUE INDEX "dim_sucursal_id_negocio_nombre_key" ON "analitica"."dim_sucursal"("id_negocio", "nombre");

-- CreateIndex
CREATE INDEX "dim_medio_pago_id_negocio_idx" ON "analitica"."dim_medio_pago"("id_negocio");

-- CreateIndex
CREATE UNIQUE INDEX "dim_medio_pago_id_negocio_nombre_key" ON "analitica"."dim_medio_pago"("id_negocio", "nombre");

-- AlterTable: dos columnas nuevas, ambas nulas (una venta sigue siendo
-- valida si el archivo no traia sucursal o medio de pago).
ALTER TABLE "analitica"."fact_ventas" ADD COLUMN "id_sucursal" TEXT,
ADD COLUMN "id_medio_pago" TEXT;

-- CreateIndex
CREATE INDEX "fact_ventas_id_sucursal_idx" ON "analitica"."fact_ventas"("id_sucursal");

-- CreateIndex
CREATE INDEX "fact_ventas_id_medio_pago_idx" ON "analitica"."fact_ventas"("id_medio_pago");

-- AddForeignKey
ALTER TABLE "analitica"."fact_ventas" ADD CONSTRAINT "fact_ventas_id_sucursal_fkey" FOREIGN KEY ("id_sucursal") REFERENCES "analitica"."dim_sucursal"("id_sucursal") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "analitica"."fact_ventas" ADD CONSTRAINT "fact_ventas_id_medio_pago_fkey" FOREIGN KEY ("id_medio_pago") REFERENCES "analitica"."dim_medio_pago"("id_medio_pago") ON DELETE SET NULL ON UPDATE CASCADE;
