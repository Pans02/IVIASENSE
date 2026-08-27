-- Este script se ejecuta una sola vez, cuando la base de datos se crea por
-- primera vez. Prepara la separacion en dos esquemas y los roles con permisos
-- limitados que usaran el servidor y el servicio de analisis.

-- ----- Esquemas -----
-- "gestion": datos operativos (usuarios, negocios, archivos, importaciones,
--            procesos, auditoria, sesiones, conversaciones del chat).
-- "analitica": datos preparados para el panel (modelo estrella: dimensiones y
--            hechos como ventas, costos, inventario).
CREATE SCHEMA IF NOT EXISTS gestion;
CREATE SCHEMA IF NOT EXISTS analitica;

-- ----- Rol del servidor (Node / API) -----
-- Lee y escribe en "gestion". Solo lee en "analitica" (para mostrar el panel).
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'servidor_app') THEN
    CREATE ROLE servidor_app LOGIN PASSWORD 'cambiar_clave_servidor';
  END IF;
END
$$;

GRANT USAGE ON SCHEMA gestion TO servidor_app;
GRANT USAGE ON SCHEMA analitica TO servidor_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA gestion
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO servidor_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA gestion
  GRANT USAGE, SELECT ON SEQUENCES TO servidor_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA analitica
  GRANT SELECT ON TABLES TO servidor_app;

-- ----- Rol del servicio de analisis (Python) -----
-- Lee los datos en bruto de "gestion" y escribe el resultado en "analitica".
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'servicio_analisis') THEN
    CREATE ROLE servicio_analisis LOGIN PASSWORD 'cambiar_clave_analisis';
  END IF;
END
$$;

GRANT USAGE ON SCHEMA gestion TO servicio_analisis;
GRANT USAGE ON SCHEMA analitica TO servicio_analisis;
ALTER DEFAULT PRIVILEGES IN SCHEMA gestion
  GRANT SELECT ON TABLES TO servicio_analisis;
ALTER DEFAULT PRIVILEGES IN SCHEMA gestion
  GRANT INSERT, UPDATE ON TABLES TO servicio_analisis;  -- solo para procesos e importaciones
ALTER DEFAULT PRIVILEGES IN SCHEMA analitica
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO servicio_analisis;
ALTER DEFAULT PRIVILEGES IN SCHEMA analitica
  GRANT USAGE, SELECT ON SEQUENCES TO servicio_analisis;

-- Nota: las contrasenas de estos roles son de ejemplo. En un entorno real se
-- cambian y se guardan como variables de entorno, nunca en el repositorio.
