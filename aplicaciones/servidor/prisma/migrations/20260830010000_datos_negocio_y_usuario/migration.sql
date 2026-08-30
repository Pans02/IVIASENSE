-- Mas datos del negocio y datos de contacto opcionales del usuario.
ALTER TABLE "gestion"."negocios"
  ADD COLUMN "area" TEXT,
  ADD COLUMN "tamano" TEXT,
  ADD COLUMN "region" TEXT,
  ADD COLUMN "comuna" TEXT,
  ADD COLUMN "anio_inicio" INTEGER,
  ADD COLUMN "moneda" TEXT NOT NULL DEFAULT 'CLP';

ALTER TABLE "gestion"."usuarios"
  ADD COLUMN "telefono" TEXT,
  ADD COLUMN "direccion" TEXT;
