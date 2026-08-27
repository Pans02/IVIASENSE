# Visión general de la arquitectura

## Los tres servicios

### `aplicaciones/web` — Interfaz web
- React + Vite + TypeScript.
- Lo que ve y usa el dueño del negocio: inicio de sesión, lista de negocios,
  panel con indicadores y gráficos, carga de archivos, chat.
- Nunca habla directamente con la base de datos. Solo con el servidor.

### `aplicaciones/servidor` — Servidor y API
- Node.js + Express + TypeScript.
- Es el único que expone una API al navegador.
- Responsable de: registro e inicio de sesión, seguridad, usuarios, negocios,
  accesos, subida de archivos, y de pedir trabajo al servicio de análisis.
- Único que escribe en el esquema `gestion`. Lee del esquema `analitica` para
  mostrar el panel.

### `aplicaciones/analisis` — Servicio de datos e IA
- Python + FastAPI.
- Un solo servicio que hace: limpieza de datos (ETL), cálculo de indicadores,
  modelos de predicción y los agentes de IA.
- Solo lo llama el servidor (con un token entre servicios). No se publica al
  exterior.
- Escribe en el esquema `analitica`.

## Base de datos

Una instancia de PostgreSQL con dos esquemas:

- `gestion`: datos operativos (fuente de verdad).
- `analitica`: modelo estrella para el panel (datos derivados).

Ver [../modelo-de-datos/](../modelo-de-datos/).

## Comunicación

| De → a | Cómo |
|---|---|
| web → servidor | HTTP/JSON. Token de acceso en la cabecera. |
| servidor → análisis | HTTP/JSON por la red interna. Token entre servicios. |
| servidor → base de datos | Prisma (esquema `gestion` lectura/escritura, `analitica` solo lectura). |
| análisis → base de datos | SQLAlchemy (lee `gestion`, escribe `analitica`). |

Trabajos largos: la tabla `procesos` guarda el estado; la web consulta el avance.

## Carpetas de apoyo

| Carpeta | Contenido |
|---|---|
| `compartido/tipos` | Tipos TypeScript comunes a web y servidor (roles, estados, formas de datos que viajan por la API) |
| `compartido/contratos` | Descripción de la API (OpenAPI) y clientes generados |
| `base-de-datos/vistas` | Vistas SQL de análisis (consultas de indicadores) |
| `base-de-datos/datos-iniciales` | Datos de arranque: calendario (`dim_tiempo`), ejemplos de demostración |
| `docker` | Definiciones de contenedores |

## Despliegue (resumen)

1. Ahora: todo en la máquina de desarrollo; base de datos en Docker.
2. Mes 2–4: más servicios en Docker; imágenes de producción.
3. Mes 5: servidor local físico (Xiaomi 11T Pro + Debian) y luego Google Cloud
   con HTTPS.
