# Plan detallado — Mes 1 y Mes 2 (la "carcasa")

Objetivo de estos dos meses: dejar la **base técnica** lista y funcionando de
extremo a extremo, para luego construir encima las funciones principales.

Las fechas son orientativas.

---

## MES 1 — Base de la plataforma

**Meta:** que el dueño de un negocio pueda registrarse, iniciar sesión, crear
sus negocios y ver una primera interfaz. Autenticación básica y límite de
intentos de inicio de sesión. **Un solo tipo de usuario (el dueño); no hay
usuarios compartidos ni roles dentro del negocio** — IVIASENSE es una
herramienta de análisis y apoyo, no de gestión.

### Semana 1 — Estructura y documentación  ← HECHO
- [x] Repositorio Git.
- [x] Estructura de carpetas del proyecto.
- [x] Base de datos PostgreSQL en Docker + visor.
- [x] Documentación: ficha del proyecto, decisiones, arquitectura, modelo de datos.
- [ ] Backlog con los requisitos RF-01…RF-18 (en GitHub cuando exista el remoto).

### Semana 2 — Esqueletos que arrancan  ← HECHO
- [x] Servidor (Node + Express + TypeScript): configuración validada, manejo
      central de errores, registro de eventos, cabeceras de seguridad (Helmet),
      CORS con lista blanca, lectura de JSON con límite, ruta `/api/estado`.
      Prisma se conecta en la Semana 3.
- [x] Web (React + Vite + TypeScript): Tailwind 4 con tokens de diseño de marca,
      navegación (react-router), cliente para llamar a la API, animaciones
      (framer-motion), página de inicio que comprueba la conexión con el servidor.
- [x] Servicio de análisis (Python + FastAPI): esqueleto con ruta `/estado` y
      lectura de configuración.
- [x] Los tres arrancan, responden y tienen una prueba automática cada uno.

### Semana 3 — Base de datos y migraciones  ← HECHO
- [x] Esquema `gestion` completo: usuarios, sesiones, intentos_login, negocios
      (con `id_propietario`), fuentes, archivos, importaciones, datos_en_bruto,
      procesos, historial_negocio, auditoria, conversaciones, mensajes.
- [x] Esquema `analitica` mínimo: `dim_tiempo`, `dim_negocio`, `dim_producto`,
      `fact_ventas`.
- [x] Prisma conectado en el servidor (cliente único + comprobación de salud).
- [x] Primera migración creada y aplicada (`20260827_inicial`).
- [x] Datos iniciales: calendario 2023–2027 (1826 días), usuario y negocio de
      ejemplo, productos y ventas de muestra. Script que se puede repetir.
- [x] Ruta `/api/estado` comprueba la base de datos; `/api/estado/resumen`
      (solo desarrollo) cuenta filas para verificar el circuito completo.
- [x] Arranque con un solo comando: `docker compose up --build` levanta web,
      servidor, análisis y base de datos, aplica migraciones y carga datos.
      Ver [como-ejecutar.md](como-ejecutar.md).

### Semana 4 — Cuentas, negocios y primera interfaz  ← HECHO
- [x] Registro, inicio de sesión, cierre de sesión, refresco de sesión.
      Token de acceso corto (JWT, cabecera Authorization) + token de refresco
      largo y opaco (cookie httpOnly SameSite=Strict, hash en la tabla
      `sesiones`, rotación en cada refresco).
- [x] Límite de intentos de inicio de sesión: contador y bloqueo temporal por
      cuenta (`usuarios.intentos_fallidos` / `bloqueado_hasta`), registro
      completo con IP en `intentos_login` y freno por IP en registro/inicio.
- [x] Comprobaciones de seguridad por petición: middleware `autenticado`
      (usuario) → `negocioPropio` (el negocio es del dueño; **aislamiento en un
      solo sitio**).
- [x] **Un solo tipo de usuario: el dueño.** Cada persona solo ve y usa los
      negocios que ha creado. Sin invitaciones ni roles dentro del negocio.
      `negocios.id_propietario` sustituye a la antigua tabla `usuario_negocio`.
- [x] Endpoints: `GET/POST /api/negocios`, `GET/PATCH/DELETE /api/negocios/:id`,
      `GET /api/acceso/yo`.
- [x] Interfaz: inicio de sesión, registro, lista de negocios con creación,
      selector de negocio activo (barra superior + `localStorage`) y panel
      vacío. Rutas protegidas y renovación de sesión transparente.
- [x] Registro en auditoría (`auditoria`) e historial (`historial_negocio`) de:
      registro, inicio de sesión y crear/editar/eliminar negocio.
- [x] Pruebas: tokens, validación de datos de acceso y protección de rutas
      (servidor); render de la interfaz pública (web). Verde sin base de datos.

### Cierre de Mes 1  ← HECHO
- [x] Recorrido completo verificado contra PostgreSQL local (nativo, v17):
      registrar → `/acceso/yo` → crear negocio → ver → editar → listar
      (cambiar de negocio) → eliminar. Comprobado además: aislamiento (otro
      usuario recibe 404 en un negocio ajeno), inicio de sesión, refresco con
      rotación de sesión, y bloqueo tras 5 intentos fallidos (429). Auditoría
      e historial escritos correctamente.
- [x] Ronda de pruebas del Mes 1: servidor 13, web 2, análisis 1 — todo verde.
- [x] Integración continua mínima: `.github/workflows/ci.yml` ejecuta
      `revisar-tipos` + `pruebas` (Node) y `pytest` (Python) en cada push y PR.
      Se activará al añadir el remoto en GitHub.

### Adelantos de seguridad (eran del Mes 4, hechos antes a petición del usuario)
- [x] **Verificación en dos pasos (TOTP)**: activar con QR, exigir el código al
      iniciar sesión, desactivar con código. Endpoints `/api/acceso/2fa/*`.
- [x] **Protección de datos (Ley 19.628 / 21.719 de Chile)**: consentimiento con
      fecha en el registro, política de privacidad (`/privacidad`), descarga de
      datos (`GET /api/acceso/exportar`) y borrado de cuenta
      (`DELETE /api/acceso/cuenta`). Ver [proteccion-de-datos.md](proteccion-de-datos.md).
- [x] Endurecimiento: límite por IP también en el cambio de clave, algoritmo del
      JWT fijado, `trust proxy` explícito (IP no falseable), CSP en la web,
      página de "Mi cuenta" (perfil, contraseña, 2FA, datos).
- [ ] Pendiente: verificación de correo, códigos de respaldo de 2FA, cifrado en
      reposo y copias — quedan para los Meses 4–5.

---

## MES 2 — Datos + panel

**Meta:** que un negocio pueda cargar sus datos y obtener información real.
Seguridad del mes: validación de archivos.

### Semana 5 — Carga de archivos  ← HECHO
- [x] Subida de Excel (.xlsx, .xls) y CSV (con detección de delimitador `,`/`;`),
      con arrastrar y soltar.
- [x] Validación: formato (extensión), tamaño (10 MB, `multer`), y que el
      archivo tenga columnas y filas.
- [x] Guardado en disco con hash SHA-256 (`CARPETA_ALMACENAMIENTO/<negocio>/`) y
      registro en `archivos` e `importaciones`.
- [x] Detección de columnas y volcado de una muestra (200 filas) a
      `datos_en_bruto` con tipo adivinado por celda.
- [x] Pantalla de "resultado de la importación": estado, columnas detectadas,
      vista previa de filas; historial de subidas en el Resumen.
- [x] Endpoints `POST/GET /api/negocios/:id/importaciones[/:idImp]`; pruebas de
      lectura y de protección de rutas. Verificado de extremo a extremo.

### Semana 6 — Limpieza de datos (ETL)  ← HECHO
- [x] Servicio de análisis (Python): ruta `POST /etl/ejecutar` protegida con el
      token entre servicios.
- [x] Mapeo automático de columnas (sinónimos: fecha/producto/cantidad/precio/
      costo/descuento/total) y detección de las que faltan.
- [x] Limpieza con Pandas: números en varios formatos (`1.234,56`, `$1.500`),
      fechas día/mes/año e ISO; filas sin fecha/producto/cantidad se descartan.
- [x] Carga de `analitica.dim_producto`, `analitica.dim_negocio` y
      `analitica.fact_ventas` (con ingreso, costo y margen calculados).
- [x] Actualización de `importaciones` (`procesado`, `registros_validos`,
      `registros_error`) y registro en `procesos` (tipo `etl`, resultado JSON).
- [x] Botón "Procesar y cargar" en la web; el servidor Node orquesta la llamada.
- [x] Pruebas del mapeo y de la limpieza (Python); verificado de extremo a
      extremo con los tres servicios.
- [x] Contenedor del servicio de análisis en Docker: probado con Docker
      Desktop activo (2026-09-21). Se corrigió `configuracion.py`, que
      calculaba la raíz del repo con una profundidad de carpetas fija
      (`parents[4]`) valida solo en local; dentro del contenedor (que solo
      copia `aplicaciones/analisis`, sin el resto del monorepo) esa
      profundidad no existe y el servicio no arrancaba (`IndexError: 4`).
      Ahora busca `.env` subiendo directorios y sigue sin fallar si no lo
      encuentra (caso Docker, donde las variables las inyecta docker-compose).

### Semana 7 — Motor de indicadores  ← HECHO
- [x] Vistas SQL (`base-de-datos/vistas/0001_ventas_diaria.sql`,
      `0002_ventas_producto.sql`), aplicadas con `npm run vistas`
      (`aplicaciones/servidor/prisma/aplicar-vistas.ts`, paso aparte de
      Prisma, como fija la decisión 0003).
- [x] Endpoints de indicadores: ingresos, gastos, ganancia/pérdida, márgenes,
      productos más y menos vendidos, tendencias.
- [x] Todos filtrados por negocio (middleware `negocioPropio`). Catálogo con
      lista blanca en `indicadores.catalogo.ts`
      (`GET /api/negocios/:id/indicadores` lista los disponibles,
      `GET .../indicadores/:nombre` ejecuta uno) — serán las herramientas de
      la IA en el Mes 3.
- [x] Corrección encontrada al probar con datos reales (`documentacion/Excel
      De Prueba/`): el mapeo de columnas del ETL (Semana 6) solo reconocía
      cabeceras en español; se amplió `mapeo.py` con sinónimos en inglés
      (quantity, unit price, product category...).
- [x] Corrección de fiabilidad en el ETL: las filas con fecha fuera del
      calendario cargado (`dim_tiempo`, 2023–2027) se descartaban en
      silencio y la importación se marcaba igual como "completada". Ahora
      se cuentan como filas descartadas y se informan en `observaciones`.
- [x] Verificado de extremo a extremo con los 4 CSV de prueba: registro →
      negocio → subir → procesar (ETL) → `resumen` / `tendencia` /
      `productos`, con filtro de fechas y validación de parámetros.
- [x] A petición del usuario: cada fila de `fact_ventas` guarda ahora
      `id_importacion` (migración `agregar_id_importacion_fact_ventas`,
      columna nullable, sin FK entre esquemas). Los tres indicadores aceptan
      `idImportacion` opcional: sin él, ven todo el negocio (global); con él,
      solo lo que aportó ese archivo — verificado que ambas vistas suman
      exacto (archivo 1 + archivo 2 = global).
- [x] `DELETE /api/negocios/:id/importaciones/:id`: borra el archivo y, si
      estaba procesado, las ventas que cargó. Exige `{ confirmar: true }`
      en el cuerpo (422 si falta). El archivo físico solo se borra si ninguna
      otra importación del negocio comparte la misma ruta (deduplicación por
      hash). `eliminarNegocio` ahora también borra la carpeta del negocio en
      disco (antes solo borraba la base de datos).

### Semana 8 — Panel  ← HECHO
- [x] Panel en React con Recharts: 4 tarjetas de indicadores (ingresos,
      margen con % sobre ingresos, costos, ticket promedio), gráfico de área
      de ingresos por mes (Recharts, un solo acento, `stroke`/`fill` de la
      paleta del proyecto), tabla de productos más/menos vendidos, alertas
      en lenguaje simple (margen negativo/bajo/bueno, producto destacado).
- [x] Filtros en una sola fila, arriba del contenido que afectan (regla del
      skill de dataviz usado para diseñarlo): atajos de fecha (30/90 días,
      este año, todo) y, si hay más de un archivo procesado, un selector
      "todo el negocio" / "solo este archivo" (usa `idImportacion` de la
      Semana 7).
- [x] Paleta de 2 colores (acento + dorado) validada contra daltonismo con
      `validate_palette.js` del skill de dataviz antes de usarla; al final se
      simplificó la tendencia a una sola serie (ingresos) para evitar el
      "WARN" de contraste del dorado sobre fondo claro.
- [x] Verificado en un navegador real (Playwright, no solo tipos/pruebas):
      capturas con datos de dos archivos distintos, filtro global vs. por
      archivo (los números cuadran exacto con lo verificado por API en la
      Semana 7), alternar más/menos vendidos.
- [x] Contenedores del servidor y de la web en Docker: probado de extremo a
      extremo con Docker Desktop activo (2026-09-21) — los 5 servicios
      (base de datos, servidor, web, análisis, adminer) arriba, y el recorrido
      completo (login → subir CSV → procesar ETL → indicadores) verificado
      por API dentro de los contenedores. Se encontraron y corrigieron dos
      problemas propios de Docker (no del código de las Semanas 7/8 en sí):
      (1) el volumen de datos de Postgres había quedado inicializado por una
      versión anterior (16) y era incompatible con `postgres:17` del compose
      — se recreó limpio; (2) `servidor` y `analisis` son contenedores
      distintos y no compartían la carpeta de archivos subidos
      (`CARPETA_ALMACENAMIENTO`), así que el ETL no encontraba el archivo a
      procesar — se agregó un volumen compartido (`./almacenamiento`) y la
      ruta absoluta en ambos servicios; (3) el paso `npm run vistas`
      (vistas SQL de la Semana 7) nunca se había agregado al comando de
      arranque del contenedor del servidor, así que los indicadores fallaban
      con "relation ... does not exist" — se agregó al `command` de
      `docker-compose.yml`.

**A petición del usuario, añadido tras la Semana 8:**
- [x] **Interfaz bilingüe (ES/EN)**: selector de idioma (`aplicaciones/web/codigo/i18n/`)
      con un diccionario por idioma; `en.ts` se tipa contra la forma exacta de
      `es.ts` (`Ancho<T>` en `i18n/tipos.ts`), así que a una clave nueva en
      español le falta su traducción en inglés, `tsc` lo marca en vez de
      quedar en blanco en producción. Cubre toda la interfaz (incluida la
      política de privacidad y la página pública); los **datos que suben los
      usuarios** (nombres de producto, etc.) no se traducen — eso es tarea del
      agente de IA del Mes 3, no de la interfaz. Verificado en el navegador:
      cambio de idioma persiste tras recargar, registro/negocio/panel
      completos en inglés.
- [x] **Dos indicadores nuevos** (estadística, no IA) para señales menos
      obvias que pidió el usuario: `concentracion` (regla 80/20: cuántos
      productos concentran el 80% de los ingresos) y `estancados` (productos
      que vendían y llevan N días sin ninguna venta, con "hoy" relativo a la
      fecha más reciente del propio negocio, no al calendario real). Ambos
      alimentan nuevas alertas en el panel. Corregido en el camino: un bug de
      doble símbolo de porcentaje ("82%%") detectado al verificar con
      capturas de pantalla reales.

### Cierre de Mes 2  ← HECHO
- [x] Recorrido completo: subir CSV → limpieza (ETL) → indicadores → panel,
      probado de extremo a extremo con los 4 CSV de prueba.
- [x] Prueba como usuario real (además de la API): se subió un archivo con
      fechas de 2019 (fuera del calendario cargado, 2023–2027). El mensaje
      en pantalla decía algo falso — "no pudimos usar las filas porque les
      faltaba fecha, producto o cantidad" — cuando la razón real era otra.
      Un dueño real con datos antiguos se habría confundido revisando un
      archivo que en realidad estaba bien. Corregido el texto en
      `ResultadoImportacion.tsx` para explicar la razón real.
- [x] Ronda de pruebas del Mes 2: 33 pruebas de servidor + 2 de web + 8 de
      análisis (Python), todas en verde; `revisar-tipos` limpio en los tres
      servicios.

**Con esto, el Mes 2 queda cerrado. El Mes 3 empieza con los agentes de IA**
(chatbot conversacional + generador de hallazgos del panel, con un
orquestador sin IA entre los dos; ver
[decisiones/0005-agentes-de-ia.md](decisiones/0005-agentes-de-ia.md)), que
usarán como herramientas el mismo catálogo de indicadores de la Semana 7.
