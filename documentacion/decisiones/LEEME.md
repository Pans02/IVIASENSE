# Decisiones del proyecto

Cada archivo de esta carpeta registra **una decisión importante**: qué se
decidió, por qué, y qué alternativas se descartaron. Sirve para recordar el
motivo de las cosas más adelante.

| Archivo | Decisión |
|---|---|
| 0001-metodologia.md | Metodología incremental basada en RUP |
| 0002-arquitectura-general.md | Tres servicios (web, servidor, análisis) + base de datos con dos esquemas |
| 0003-base-de-datos-y-migraciones.md | PostgreSQL + Prisma; dos esquemas: `gestion` y `analitica` |
| 0004-seguridad-y-autenticacion.md | Argon2id, tokens de acceso/refresco, límite de intentos, aislamiento por negocio |
| 0005-agentes-de-ia.md | 2 agentes (chatbot + generador de hallazgos) y orquestador sin IA; Groq gratis; herramientas autorizadas, sin SQL libre |
| 0006-diseno-visual.md | Interfaz propia (sin Metabase): Tailwind + componentes propios + animaciones |
| 0007-docker-por-partes.md | Docker desde el inicio, añadiendo servicios poco a poco |
| 0008-pruebas.md | Herramientas de prueba desde el Mes 1; ronda formal al cierre de cada mes |
| 0009-nombres-en-espanol.md | Nombres de carpetas y archivos en español, simples y obvios |
