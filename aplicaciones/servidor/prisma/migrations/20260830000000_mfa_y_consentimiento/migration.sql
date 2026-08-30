-- Verificacion en dos pasos (TOTP) y consentimiento de datos.
ALTER TABLE "gestion"."usuarios"
  ADD COLUMN "mfa_activo" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "mfa_secreto" TEXT,
  ADD COLUMN "fecha_consentimiento" TIMESTAMP(3);
