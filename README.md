# IVIASENSE

Plataforma web para que dueños de negocios pequeños (PYMEs) suban sus datos de
Excel, CSV o bases de datos, los centralicen y obtengan un panel con información
clara, además de un asistente de inteligencia artificial que responde preguntas
en lenguaje sencillo, hace predicciones y sugiere acciones.

> Este proyecto es la parte práctica de una tesis. La descripción completa está
> en [documentacion/ficha-del-proyecto.md](documentacion/ficha-del-proyecto.md).

## Qué hace, en una frase

Datos del negocio → se cargan → se limpian → se guardan → se analizan → la IA los
interpreta → se simulan escenarios → se recomiendan acciones → se muestran en un
panel → el dueño decide.

## Estructura del repositorio

| Carpeta | Contenido |
|---|---|
| `aplicaciones/web/` | Interfaz web (React). Lo que ve y usa el dueño del negocio. |
| `aplicaciones/servidor/` | Servidor y API (Node + Express + TypeScript). Usuarios, negocios, archivos, seguridad. |
| `aplicaciones/analisis/` | Servicio de datos (Python). Limpieza de datos, cálculo de indicadores y los agentes de IA. |
| `compartido/` | Código compartido entre la web y el servidor (tipos y contratos de la API). |
| `base-de-datos/` | Vistas SQL de análisis y datos iniciales (calendario, ejemplos). |
| `docker/` | Definiciones de contenedores. |
| `documentacion/` | Ficha del proyecto, decisiones tomadas, arquitectura y modelo de datos. |

## Poner en marcha (desarrollo)

Requisitos: Docker Desktop. (Para el modo manual: Node 20+ y Python 3.11+.)

```bash
cp .env.ejemplo .env
docker compose up --build
```

Con eso arrancan la web (http://localhost:5173), el servidor
(http://localhost:4000), el servicio de análisis (http://localhost:8000), la
base de datos y su visor (http://localhost:8080). El servidor aplica las
migraciones y carga datos de ejemplo al arrancar.

Usuario de ejemplo: `demo@iviasense.local` / `demo12345`

Guía completa (y el modo manual sin Docker): [documentacion/como-ejecutar.md](documentacion/como-ejecutar.md).
Rutas de la API: [documentacion/api.md](documentacion/api.md).

Pruebas: `npm run pruebas` (web y servidor) · `pytest` dentro de `aplicaciones/analisis`.

## Metodología

Desarrollo **incremental basado en RUP**: cada mes se entrega algo que funciona y
se ajusta con el usuario. Ver [documentacion/decisiones/0001-metodologia.md](documentacion/decisiones/0001-metodologia.md).

## Estado actual

Mes 1, Semana 4 — ya se puede registrar una cuenta, iniciar sesión, crear
negocios, invitar personas con roles (administrador / consulta) y ver un panel
vacío. Autenticación con tokens, límite de intentos de inicio de sesión y
aislamiento entre negocios en cada petición.
Ver [documentacion/plan-mes-1-y-2.md](documentacion/plan-mes-1-y-2.md).
