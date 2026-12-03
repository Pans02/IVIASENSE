# IVIASENSE

Plataforma web para que dueños de negocios pequeños (PYMEs) suban sus datos de
Excel, CSV o bases de datos, los centralicen y obtengan un panel con información
clara, además de un asistente de inteligencia artificial que responde preguntas
en lenguaje sencillo, hace predicciones y sugiere acciones.

**Es una herramienta de apoyo para tomar decisiones, no un sistema para
administrar o gestionar el negocio.** Solo entra el **dueño**: cada persona ve
únicamente sus propios negocios. No hay usuarios invitados ni roles compartidos.

> Este proyecto es la parte práctica de una tesis. La descripción completa está
> en [documentacion/ficha-del-proyecto.md](documentacion/ficha-del-proyecto.md).

## Qué hace, en una frase

Datos del negocio → se cargan → se limpian → se guardan → se analizan → la IA los
interpreta → se simulan escenarios → se recomiendan acciones → se muestran en un
panel → el dueño decide.

## Estructura del repositorio

| Carpeta | Contenido |
|---|---|
| `aplicaciones/web/` | Interfaz web (React + Vite + TypeScript). Lo que ve y usa el dueño. |
| `aplicaciones/servidor/` | Servidor y API (Node + Express + TypeScript). Cuentas, sesiones, negocios, seguridad. |
| `aplicaciones/analisis/` | Servicio de datos (Python + FastAPI). Limpieza de datos, indicadores y agentes de IA. |
| `compartido/` | Código compartido entre la web y el servidor (tipos de la API). |
| `base-de-datos/` | Vistas SQL de análisis y datos iniciales. |
| `docker/` | Definiciones de contenedores. |
| `documentacion/` | Ficha del proyecto, decisiones, arquitectura, modelo de datos y [rutas de la API](documentacion/api.md). |

---

## Cómo arrancar el sistema

### Opción 1 — Un solo comando (Docker)

Requisito: **Docker Desktop** instalado y funcionando.

```bash
cp .env.ejemplo .env
docker compose up --build      # la primera vez
docker compose up              # las siguientes
docker compose down            # para parar
```

Levanta todo en la misma red:

| Servicio | Dirección |
|---|---|
| Web (interfaz) | http://localhost:5173 |
| Servidor / API | http://localhost:4000/api/estado |
| Servicio de análisis | http://localhost:8000/estado |
| Visor de la base de datos (Adminer) | http://localhost:8080 |

El servidor, al arrancar, **aplica las migraciones** y **carga los datos de
ejemplo** solo. Usuario de ejemplo: `demo@iviasense.local` / `demo12345`.

### Opción 2 — Manual (sin Docker para las aplicaciones)

Solo la base de datos necesita Docker (o un PostgreSQL local).

```bash
cp .env.ejemplo .env
docker compose up -d base-de-datos visor-base-de-datos   # o: npm run base-de-datos
npm install
npm run datos-iniciales        # migraciones + datos de ejemplo
npm run servidor               # http://localhost:4000
npm run web                    # en otra terminal, http://localhost:5173
```

Servicio de análisis (Python), en otra terminal:

```bash
cd aplicaciones/analisis
python -m venv .venv
.venv\Scripts\activate         # Windows
pip install -r requisitos.txt
uvicorn codigo.api.principal:app --reload --reload-dir codigo --port 8000
```

Guía detallada: [documentacion/como-ejecutar.md](documentacion/como-ejecutar.md).

### Comprobaciones

```bash
npm run revisar-tipos          # TypeScript (servidor + web)
npm run pruebas                # pruebas de servidor y web
cd aplicaciones/analisis && pytest
```

> Nota: `docker compose up --build` está verificado de extremo a extremo
> (2026-09-21) con los 5 servicios arriba. Si aun así falla, usa la Opción 2
> mientras tanto. La puerta de calidad son `revisar-tipos` + `pruebas`.

---

## Lo que hay hecho — Meses 1 y 2

### Mes 1 — Base de la plataforma

**Semana 1 — Estructura y documentación**
- [x] Repositorio Git y estructura de carpetas del proyecto.
- [x] Base de datos PostgreSQL en Docker + visor web.
- [x] Documentación: ficha del proyecto, decisiones, arquitectura, modelo de datos.
- [ ] Backlog RF-01…RF-18 en GitHub (pendiente del remoto).

**Semana 2 — Esqueletos que arrancan**
- [x] Servidor Node + Express + TypeScript: configuración validada, manejo
      central de errores, registro de eventos, cabeceras de seguridad (Helmet),
      CORS con lista blanca, `/api/estado`.
- [x] Web React + Vite + TypeScript: Tailwind 4 con tokens de marca, enrutado,
      cliente de API, animaciones, página de inicio.
- [x] Servicio de análisis Python + FastAPI: esqueleto con `/estado`.
- [x] Los tres arrancan, responden y tienen una prueba automática.

**Semana 3 — Base de datos y migraciones**
- [x] Esquema `gestion` completo (usuarios, sesiones, intentos_login, negocios,
      fuentes, archivos, importaciones, datos_en_bruto, procesos,
      historial_negocio, auditoria, conversaciones, mensajes).
- [x] Esquema `analitica` (dim_tiempo, dim_negocio, dim_producto, fact_ventas).
- [x] Prisma conectado, primera migración creada y aplicada.
- [x] Datos iniciales repetibles: calendario 2023–2027, dueño y negocio de
      ejemplo, productos y ventas de muestra.
- [x] `/api/estado` comprueba la base de datos; `/api/estado/resumen` cuenta
      filas (solo desarrollo).
- [x] Arranque con un solo comando (`docker compose up --build`).

**Semana 4 — Cuentas, negocios y primera interfaz**
- [x] Registro, inicio, cierre y refresco de sesión. Token de acceso corto
      (JWT, cabecera Authorization) + token de refresco opaco en cookie
      httpOnly SameSite=Strict, con hash en la tabla `sesiones` y rotación en
      cada refresco.
- [x] Límite de intentos de inicio de sesión: bloqueo temporal por cuenta +
      registro con IP en `intentos_login` + freno por IP para registro/inicio.
- [x] Comprobaciones de seguridad por petición: `autenticado` (usuario) →
      `negocioPropio` (el negocio es del dueño; **aislamiento en un solo sitio**).
- [x] **Un solo tipo de usuario: el dueño.** Cada persona solo ve y usa sus
      propios negocios. Sin invitaciones ni roles dentro del negocio.
- [x] Endpoints de negocios: listar los míos, crear, ver, editar y eliminar
      (`GET/POST /api/negocios`, `GET/PATCH/DELETE /api/negocios/:id`) y
      `GET /api/acceso/yo`.
- [x] Interfaz: iniciar sesión, registro, lista de negocios con creación,
      selector de negocio activo, panel vacío. Rutas protegidas y renovación de
      sesión transparente.
- [x] Auditoría (`auditoria`) e historial (`historial_negocio`) de: registro,
      inicio de sesión y crear/editar/eliminar negocio.
- [x] Pruebas: tokens, validación de datos y protección de rutas (servidor);
      render de la interfaz pública (web). Verde sin base de datos.

**Cierre de Mes 1**
- [x] Recorrido completo probado contra PostgreSQL local: registrar → iniciar
      sesión → crear/ver/editar/eliminar negocio → cambiar de negocio.
      Verificado también el aislamiento (un usuario no ve negocios de otro),
      el refresco de sesión y el bloqueo por intentos fallidos.
- [x] Ronda de pruebas del Mes 1: 20 pruebas en verde (servidor, web, análisis).
- [x] Integración continua mínima: `.github/workflows/ci.yml` (tipos + pruebas
      en cada push/PR; se activa al añadir el remoto de GitHub).

### Adelantos de seguridad *(eran del Mes 4)*

- [x] **Verificación en dos pasos (TOTP)**: activar con QR, exigir el código al
      entrar, desactivar con código. Página *Mi cuenta*.
- [x] **Protección de datos (Chile)**: consentimiento en el registro, política de
      privacidad, descargar mis datos y eliminar mi cuenta. Ver
      [documentacion/proteccion-de-datos.md](documentacion/proteccion-de-datos.md).
- [x] Endurecimiento: límite en el cambio de clave, algoritmo del JWT fijado,
      IP no falseable, CSP en la web.

### Mes 2 — Datos + panel  ← HECHO

**Semana 5 — Carga de archivos**
- [x] Subida de Excel y CSV (arrastrar y soltar), con detección de delimitador.
- [x] Validación del archivo (formato, tamaño 10 MB, columnas y filas).
- [x] Guardado en `archivos` (hash SHA-256, carpeta local) e `importaciones`.
- [x] Detección de columnas y volcado de una muestra a `datos_en_bruto`.
- [x] Pantalla de "resultado de la importación" + historial en el Resumen.

**Semana 6 — Limpieza de datos (ETL)**
- [x] Servicio de análisis (Python): `POST /etl/ejecutar` con token entre servicios.
- [x] Mapeo automático de columnas + limpieza con Pandas (números y fechas en
      varios formatos; filas incompletas se descartan).
- [x] Carga de `dim_producto`, `dim_negocio` y `fact_ventas` (ingreso, costo,
      margen). Actualiza `importaciones` y `procesos`.
- [x] Botón "Procesar y cargar" en la web; verificado con los tres servicios.

**Semana 7 — Motor de indicadores**
- [x] Vistas SQL de análisis (`base-de-datos/vistas/`): ventas por día y por
      producto, base de los indicadores.
- [x] Endpoints de indicadores: ingresos, gastos, ganancia/pérdida, márgenes,
      productos más y menos vendidos, tendencias. Todos filtrados por negocio.
- [x] Catálogo con lista blanca (`GET /api/negocios/:id/indicadores` lista los
      disponibles; `GET .../indicadores/:nombre` los ejecuta) — serán las
      herramientas de la IA en el Mes 3.
- [x] Verificado de extremo a extremo con los CSV de prueba: subida → ETL →
      indicadores.

**Semana 8 — Panel**
- [x] Panel en React con Recharts: 4 tarjetas de indicadores (ingresos, margen,
      costos, ticket promedio), gráfico de tendencia mensual, tabla de
      productos más/menos vendidos, alertas en lenguaje simple (margen bajo o
      negativo, producto destacado).
- [x] Filtros en una sola fila arriba del panel: rango de fechas (con
      atajos: 30/90 días, este año, todo) y, cuando hay más de un archivo
      procesado, un selector para ver "todo el negocio" o solo el aporte de
      un archivo concreto.
- [x] Verificado en el navegador real (Playwright): carga con datos de dos
      archivos distintos, filtro global vs. por archivo (los números cuadran
      exacto), alternar más/menos vendidos.
- [x] Contenedores del servidor y de la web en Docker: verificado (ver
      detalle en `documentacion/plan-mes-1-y-2.md`, Semana 8).

**Cierre de Mes 2**
- [x] Recorrido completo: subir CSV → limpieza (ETL) → indicadores → panel,
      probado de extremo a extremo con archivos reales.
- [x] Prueba como usuario real (no solo API): con un archivo problemático
      (fechas de 2019, fuera del calendario cargado) se encontró que el
      mensaje de error en pantalla decía algo falso ("le faltaba fecha,
      producto o cantidad"). Corregido para explicar la razón real.
- [x] Ronda de pruebas del Mes 2: 33 pruebas Node + 2 web + 8 Python, todas en
      verde; `revisar-tipos` limpio.

Plan detallado: [documentacion/plan-mes-1-y-2.md](documentacion/plan-mes-1-y-2.md).

---

## Metodología

Desarrollo **incremental basado en RUP**: cada mes se entrega algo que funciona y
se ajusta con el usuario. Ver
[documentacion/decisiones/0001-metodologia.md](documentacion/decisiones/0001-metodologia.md).
