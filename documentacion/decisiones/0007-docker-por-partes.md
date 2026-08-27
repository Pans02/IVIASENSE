# 0007 — Docker por partes

## Contexto

El cronograma original ponía Docker en el Mes 4. Se prefiere adelantarlo para
tener desde el inicio la misma base de datos en todos los entornos, pero sin la
fricción de contenerizar servicios que cambian de forma cada día.

## Decisión

Docker desde la Semana 1, añadiendo servicios poco a poco:

| Momento | Se conteneriza | Corre fuera de contenedor |
|---|---|---|
| Semana 1 (ahora) | Base de datos (PostgreSQL) + visor (Adminer) | servidor, web, análisis (con recarga en caliente) |
| Semanas 2–3 | + servicio de análisis (Python) cuando exista | servidor, web |
| Mes 2 | + servidor y web con imágenes de desarrollo; + Redis al añadir la cola | — |
| Mes 4 | Imágenes de producción (multi-etapa, usuario sin privilegios, healthchecks) y `docker-compose.prod.yml` | — |
| Mes 5 | Despliegue en servidor local (Xiaomi + Debian) y luego Google Cloud + HTTPS | — |

## Motivo

- Paridad y reproducibilidad de la base de datos desde el día 1.
- Evita perder tiempo reconstruyendo imágenes de servicios inestables al principio.
- El equipo aprende Docker de forma progresiva, como se pidió.
