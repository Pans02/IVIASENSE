# servidor

Servidor y API de IVIASENSE. Node.js + Express + TypeScript.

Responsable de: registro e inicio de sesión, seguridad, usuarios, negocios,
accesos, subida de archivos y comunicación con el servicio de análisis.

## Estructura prevista (se crea en la Semana 2 del Mes 1)

```
codigo/
  configuracion/     Lectura y validación de variables de entorno
  base-de-datos/     Cliente Prisma y utilidades de acceso a datos
  seguridad/         Comprobaciones por petición: token, usuario→negocio, rol, aislamiento, límite de intentos
  comun/             Errores, registro de eventos, validación, tipos
  aplicacion/        Arranque del servidor y unión de rutas
  modulos/           Una carpeta por área:
    usuarios/  negocios/  accesos/  fuentes/  archivos/
    importaciones/  indicadores/  chat/  auditoria/
  trabajos/          Llamadas al servicio de análisis y seguimiento de procesos
prisma/
  schema.prisma      Definición de las tablas (esquemas gestion y analitica)
  migrations/         Historial de cambios de la base de datos
pruebas/
```
