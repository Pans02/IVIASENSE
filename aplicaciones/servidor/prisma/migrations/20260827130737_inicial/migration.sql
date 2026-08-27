-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "analitica";

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "gestion";

-- CreateEnum
CREATE TYPE "gestion"."RolGeneral" AS ENUM ('normal', 'soporte');

-- CreateEnum
CREATE TYPE "gestion"."RolNegocio" AS ENUM ('administrador', 'consulta');

-- CreateEnum
CREATE TYPE "gestion"."EstadoProceso" AS ENUM ('pendiente', 'en_curso', 'completado', 'error');

-- CreateEnum
CREATE TYPE "gestion"."AutorMensaje" AS ENUM ('usuario', 'ia');

-- CreateTable
CREATE TABLE "gestion"."usuarios" (
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "correo" TEXT NOT NULL,
    "clave_hash" TEXT NOT NULL,
    "rol_general" "gestion"."RolGeneral" NOT NULL DEFAULT 'normal',
    "estado" TEXT NOT NULL DEFAULT 'activo',
    "fecha_creacion" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "intentos_fallidos" INTEGER NOT NULL DEFAULT 0,
    "bloqueado_hasta" TIMESTAMP(3),

    CONSTRAINT "usuarios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "gestion"."sesiones" (
    "id" TEXT NOT NULL,
    "id_usuario" TEXT NOT NULL,
    "hash_token" TEXT NOT NULL,
    "dispositivo" TEXT,
    "ip" TEXT,
    "fecha_creacion" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fecha_expira" TIMESTAMP(3) NOT NULL,
    "revocada" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "sesiones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "gestion"."intentos_login" (
    "id" TEXT NOT NULL,
    "correo" TEXT NOT NULL,
    "ip" TEXT,
    "exito" BOOLEAN NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "intentos_login_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "gestion"."negocios" (
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "sector" TEXT,
    "descripcion" TEXT,
    "fecha_creacion" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "estado" TEXT NOT NULL DEFAULT 'activo',
    "configuracion" JSONB NOT NULL DEFAULT '{}',

    CONSTRAINT "negocios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "gestion"."usuario_negocio" (
    "id_usuario" TEXT NOT NULL,
    "id_negocio" TEXT NOT NULL,
    "rol_negocio" "gestion"."RolNegocio" NOT NULL,
    "fecha_asignacion" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "usuario_negocio_pkey" PRIMARY KEY ("id_usuario","id_negocio")
);

-- CreateTable
CREATE TABLE "gestion"."fuentes" (
    "id" TEXT NOT NULL,
    "id_negocio" TEXT NOT NULL,
    "tipo_fuente" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "conexion" TEXT,
    "descripcion" TEXT,
    "estado" TEXT NOT NULL DEFAULT 'activa',

    CONSTRAINT "fuentes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "gestion"."archivos" (
    "id" TEXT NOT NULL,
    "id_negocio" TEXT NOT NULL,
    "id_fuente" TEXT,
    "nombre" TEXT NOT NULL,
    "formato" TEXT NOT NULL,
    "tamano" INTEGER NOT NULL,
    "ubicacion" TEXT NOT NULL,
    "hash" TEXT NOT NULL,
    "fecha_carga" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "estado" TEXT NOT NULL DEFAULT 'cargado',

    CONSTRAINT "archivos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "gestion"."importaciones" (
    "id" TEXT NOT NULL,
    "id_archivo" TEXT NOT NULL,
    "fecha_inicio" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fecha_fin" TIMESTAMP(3),
    "estado" "gestion"."EstadoProceso" NOT NULL DEFAULT 'pendiente',
    "registros_totales" INTEGER NOT NULL DEFAULT 0,
    "registros_validos" INTEGER NOT NULL DEFAULT 0,
    "registros_error" INTEGER NOT NULL DEFAULT 0,
    "observaciones" TEXT,

    CONSTRAINT "importaciones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "gestion"."datos_en_bruto" (
    "id" TEXT NOT NULL,
    "id_importacion" TEXT NOT NULL,
    "fila" INTEGER NOT NULL,
    "columna" TEXT NOT NULL,
    "valor_original" TEXT,
    "tipo_detectado" TEXT,
    "estructura" JSONB,
    "error" TEXT,
    "fecha_creacion" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "datos_en_bruto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "gestion"."procesos" (
    "id" TEXT NOT NULL,
    "id_negocio" TEXT NOT NULL,
    "tipo_proceso" TEXT NOT NULL,
    "descripcion" TEXT,
    "estado" "gestion"."EstadoProceso" NOT NULL DEFAULT 'pendiente',
    "fecha_ejecucion" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resultado" JSONB,
    "observaciones" TEXT,

    CONSTRAINT "procesos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "gestion"."historial_negocio" (
    "id" TEXT NOT NULL,
    "id_negocio" TEXT NOT NULL,
    "evento" TEXT NOT NULL,
    "descripcion" TEXT,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "historial_negocio_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "gestion"."auditoria" (
    "id" TEXT NOT NULL,
    "id_usuario" TEXT,
    "accion" TEXT NOT NULL,
    "entidad_afectada" TEXT,
    "id_entidad" TEXT,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ip_origen" TEXT,
    "detalles" JSONB,

    CONSTRAINT "auditoria_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "gestion"."conversaciones" (
    "id" TEXT NOT NULL,
    "id_negocio" TEXT NOT NULL,
    "id_usuario" TEXT NOT NULL,
    "titulo" TEXT,
    "fecha_creacion" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "conversaciones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "gestion"."mensajes" (
    "id" TEXT NOT NULL,
    "id_conversacion" TEXT NOT NULL,
    "autor" "gestion"."AutorMensaje" NOT NULL,
    "contenido" TEXT NOT NULL,
    "herramientas_usadas" JSONB,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mensajes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "analitica"."dim_tiempo" (
    "id_tiempo" INTEGER NOT NULL,
    "fecha" DATE NOT NULL,
    "dia" INTEGER NOT NULL,
    "mes" INTEGER NOT NULL,
    "trimestre" INTEGER NOT NULL,
    "ano" INTEGER NOT NULL,
    "semana" INTEGER NOT NULL,
    "es_fin_de_semana" BOOLEAN NOT NULL,
    "es_feriado" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "dim_tiempo_pkey" PRIMARY KEY ("id_tiempo")
);

-- CreateTable
CREATE TABLE "analitica"."dim_negocio" (
    "id_negocio" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "sector" TEXT,
    "region" TEXT,
    "tamano" TEXT,
    "fecha_inicio" TIMESTAMP(3),
    "estado" TEXT,

    CONSTRAINT "dim_negocio_pkey" PRIMARY KEY ("id_negocio")
);

-- CreateTable
CREATE TABLE "analitica"."dim_producto" (
    "id_producto" TEXT NOT NULL,
    "id_negocio" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "categoria" TEXT,
    "subcategoria" TEXT,
    "marca" TEXT,
    "unidad_medida" TEXT,
    "descripcion" TEXT,

    CONSTRAINT "dim_producto_pkey" PRIMARY KEY ("id_producto")
);

-- CreateTable
CREATE TABLE "analitica"."fact_ventas" (
    "id_venta" TEXT NOT NULL,
    "id_tiempo" INTEGER NOT NULL,
    "id_negocio" TEXT NOT NULL,
    "id_producto" TEXT NOT NULL,
    "cantidad" DECIMAL(14,3) NOT NULL,
    "precio_unitario" DECIMAL(14,2) NOT NULL,
    "descuento" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "ingreso" DECIMAL(14,2) NOT NULL,
    "costo" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "margen" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "impuesto" DECIMAL(14,2) NOT NULL DEFAULT 0,

    CONSTRAINT "fact_ventas_pkey" PRIMARY KEY ("id_venta")
);

-- CreateIndex
CREATE UNIQUE INDEX "usuarios_correo_key" ON "gestion"."usuarios"("correo");

-- CreateIndex
CREATE UNIQUE INDEX "sesiones_hash_token_key" ON "gestion"."sesiones"("hash_token");

-- CreateIndex
CREATE INDEX "sesiones_id_usuario_idx" ON "gestion"."sesiones"("id_usuario");

-- CreateIndex
CREATE INDEX "intentos_login_correo_fecha_idx" ON "gestion"."intentos_login"("correo", "fecha");

-- CreateIndex
CREATE INDEX "usuario_negocio_id_negocio_idx" ON "gestion"."usuario_negocio"("id_negocio");

-- CreateIndex
CREATE INDEX "fuentes_id_negocio_idx" ON "gestion"."fuentes"("id_negocio");

-- CreateIndex
CREATE INDEX "archivos_id_negocio_idx" ON "gestion"."archivos"("id_negocio");

-- CreateIndex
CREATE INDEX "importaciones_id_archivo_idx" ON "gestion"."importaciones"("id_archivo");

-- CreateIndex
CREATE INDEX "datos_en_bruto_id_importacion_idx" ON "gestion"."datos_en_bruto"("id_importacion");

-- CreateIndex
CREATE INDEX "procesos_id_negocio_idx" ON "gestion"."procesos"("id_negocio");

-- CreateIndex
CREATE INDEX "historial_negocio_id_negocio_idx" ON "gestion"."historial_negocio"("id_negocio");

-- CreateIndex
CREATE INDEX "auditoria_fecha_idx" ON "gestion"."auditoria"("fecha");

-- CreateIndex
CREATE INDEX "conversaciones_id_negocio_idx" ON "gestion"."conversaciones"("id_negocio");

-- CreateIndex
CREATE INDEX "mensajes_id_conversacion_idx" ON "gestion"."mensajes"("id_conversacion");

-- CreateIndex
CREATE INDEX "dim_producto_id_negocio_idx" ON "analitica"."dim_producto"("id_negocio");

-- CreateIndex
CREATE UNIQUE INDEX "dim_producto_id_negocio_nombre_key" ON "analitica"."dim_producto"("id_negocio", "nombre");

-- CreateIndex
CREATE INDEX "fact_ventas_id_negocio_id_tiempo_idx" ON "analitica"."fact_ventas"("id_negocio", "id_tiempo");

-- CreateIndex
CREATE INDEX "fact_ventas_id_producto_idx" ON "analitica"."fact_ventas"("id_producto");

-- AddForeignKey
ALTER TABLE "gestion"."sesiones" ADD CONSTRAINT "sesiones_id_usuario_fkey" FOREIGN KEY ("id_usuario") REFERENCES "gestion"."usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gestion"."usuario_negocio" ADD CONSTRAINT "usuario_negocio_id_usuario_fkey" FOREIGN KEY ("id_usuario") REFERENCES "gestion"."usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gestion"."usuario_negocio" ADD CONSTRAINT "usuario_negocio_id_negocio_fkey" FOREIGN KEY ("id_negocio") REFERENCES "gestion"."negocios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gestion"."fuentes" ADD CONSTRAINT "fuentes_id_negocio_fkey" FOREIGN KEY ("id_negocio") REFERENCES "gestion"."negocios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gestion"."archivos" ADD CONSTRAINT "archivos_id_negocio_fkey" FOREIGN KEY ("id_negocio") REFERENCES "gestion"."negocios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gestion"."archivos" ADD CONSTRAINT "archivos_id_fuente_fkey" FOREIGN KEY ("id_fuente") REFERENCES "gestion"."fuentes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gestion"."importaciones" ADD CONSTRAINT "importaciones_id_archivo_fkey" FOREIGN KEY ("id_archivo") REFERENCES "gestion"."archivos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gestion"."datos_en_bruto" ADD CONSTRAINT "datos_en_bruto_id_importacion_fkey" FOREIGN KEY ("id_importacion") REFERENCES "gestion"."importaciones"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gestion"."procesos" ADD CONSTRAINT "procesos_id_negocio_fkey" FOREIGN KEY ("id_negocio") REFERENCES "gestion"."negocios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gestion"."historial_negocio" ADD CONSTRAINT "historial_negocio_id_negocio_fkey" FOREIGN KEY ("id_negocio") REFERENCES "gestion"."negocios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gestion"."auditoria" ADD CONSTRAINT "auditoria_id_usuario_fkey" FOREIGN KEY ("id_usuario") REFERENCES "gestion"."usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gestion"."conversaciones" ADD CONSTRAINT "conversaciones_id_negocio_fkey" FOREIGN KEY ("id_negocio") REFERENCES "gestion"."negocios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gestion"."conversaciones" ADD CONSTRAINT "conversaciones_id_usuario_fkey" FOREIGN KEY ("id_usuario") REFERENCES "gestion"."usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gestion"."mensajes" ADD CONSTRAINT "mensajes_id_conversacion_fkey" FOREIGN KEY ("id_conversacion") REFERENCES "gestion"."conversaciones"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "analitica"."fact_ventas" ADD CONSTRAINT "fact_ventas_id_tiempo_fkey" FOREIGN KEY ("id_tiempo") REFERENCES "analitica"."dim_tiempo"("id_tiempo") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "analitica"."fact_ventas" ADD CONSTRAINT "fact_ventas_id_negocio_fkey" FOREIGN KEY ("id_negocio") REFERENCES "analitica"."dim_negocio"("id_negocio") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "analitica"."fact_ventas" ADD CONSTRAINT "fact_ventas_id_producto_fkey" FOREIGN KEY ("id_producto") REFERENCES "analitica"."dim_producto"("id_producto") ON DELETE RESTRICT ON UPDATE CASCADE;
