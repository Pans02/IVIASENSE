# 0003 — Base de datos y migraciones

## Decisión

- **Motor:** PostgreSQL (una sola instancia).
- **Dos esquemas** dentro de la misma base:
  - `gestion`: datos operativos (usuarios, negocios, accesos, fuentes, archivos,
    importaciones, datos en bruto, procesos, historial, auditoría, sesiones,
    intentos de inicio de sesión, conversaciones y mensajes del chat).
  - `analitica`: modelo estrella para el panel (dimensiones y hechos).
- **Herramienta de migraciones (lado Node):** Prisma, con la opción `multiSchema`
  para manejar los dos esquemas desde un único archivo de esquema.
- **Vistas de análisis:** archivos `.sql` versionados en `base-de-datos/vistas/`,
  aplicados como paso adicional. Las consultas pesadas de agregación se hacen
  sobre esas vistas.
- **El servicio Python no define estructura** (no crea ni altera tablas): solo
  escribe datos con SQLAlchemy. El dueño único del esquema es Prisma.

## Motivo

- Prisma da tipado completo con TypeScript, buen flujo de migraciones y soporta
  varios esquemas.
- Separar `gestion` y `analitica` permite dar permisos distintos a cada servicio
  y deja claro qué es fuente de verdad y qué es derivado.
- Una sola instancia es más simple de operar para un MVP y para el servidor local.

## Alternativas descartadas

- **Drizzle:** buena opción y más ligera, pero Prisma va por delante en madurez
  de migraciones y en el manejo de varios esquemas.
- **Dos instancias de base de datos separadas:** más complejidad de operación sin
  beneficio real en esta etapa.
