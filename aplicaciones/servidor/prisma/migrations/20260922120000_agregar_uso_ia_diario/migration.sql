-- Contador de preguntas de IA por usuario y dia (Mes 3, decision 0005:
-- piso garantizado de preguntas al chatbot). Por usuario, no por negocio.

-- CreateTable
CREATE TABLE "gestion"."uso_ia_diario" (
    "id" TEXT NOT NULL,
    "id_usuario" TEXT NOT NULL,
    "fecha" DATE NOT NULL,
    "preguntas" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "uso_ia_diario_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "uso_ia_diario_id_usuario_fecha_key" ON "gestion"."uso_ia_diario"("id_usuario", "fecha");

-- AddForeignKey
ALTER TABLE "gestion"."uso_ia_diario" ADD CONSTRAINT "uso_ia_diario_id_usuario_fkey" FOREIGN KEY ("id_usuario") REFERENCES "gestion"."usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;
