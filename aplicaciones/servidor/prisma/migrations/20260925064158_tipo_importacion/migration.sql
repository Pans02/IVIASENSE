-- CreateEnum
CREATE TYPE "gestion"."TipoImportacion" AS ENUM ('ventas', 'gastos');

-- AlterTable
ALTER TABLE "gestion"."importaciones" ADD COLUMN     "tipo" "gestion"."TipoImportacion" NOT NULL DEFAULT 'ventas';
