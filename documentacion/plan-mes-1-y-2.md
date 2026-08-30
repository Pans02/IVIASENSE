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
- [ ] Contenedor del servicio de análisis en Docker (ya está el Dockerfile;
      falta probarlo con Docker Desktop activo).

### Semana 7 — Motor de indicadores
- [ ] Vistas SQL de análisis.
- [ ] Endpoints de indicadores: ingresos, gastos, ganancia/pérdida, márgenes,
      productos más y menos vendidos, tendencias.
- [ ] Todos filtrados por negocio. Diseñados como catálogo con lista blanca
      (serán las herramientas de la IA en el Mes 3).

### Semana 8 — Panel
- [ ] Panel en React con Recharts y animaciones: tarjetas de indicadores,
      gráficos, filtros (fechas, producto), tablas, alertas.
- [ ] Contenedores del servidor y de la web en Docker.

### Cierre de Mes 2
- [ ] Recorrido completo: subir CSV → limpieza → indicadores → panel.
- [ ] Ronda de pruebas del Mes 2.
