# Referencia técnica del backend de IVIASENSE

> Documento de referencia detallado del servidor, la base de datos y el servicio
> de análisis. Escrito para un ingeniero junior y para la tesis: cada término se
> explica y cada operación trae su flujo correcto y su flujo con errores.
>
> **Estado:** Mes 1 completo · Mes 2 Semanas 5 y 6 hechas. Agosto de 2026.
> Compañero del documento breve «Cómo funciona IVIASENSE».
> Versión web (Artifact): https://claude.ai/code/artifact/cd6c8400-8ae8-4959-bf98-ceae97421117

---

## 1. Qué es y en qué punto está

IVIASENSE es una **plataforma web de análisis** para dueños de negocios pequeños
(PYMEs). El dueño sube el Excel de sus ventas y la plataforma lo convierte en un
panel claro y, más adelante, en respuestas de un asistente de IA. **Es una
herramienta de apoyo a la decisión, no un sistema de gestión.**

Hay **un solo tipo de usuario: el dueño**. Cada persona entra con su cuenta y
solo ve los negocios que ella misma creó. No hay usuarios invitados ni roles
compartidos.

### Qué está construido

- **Mes 1 (base):** repositorio y estructura, base de datos con migraciones, los
  tres servicios arrancando, registro / inicio / cierre / refresco de sesión,
  verificación en dos pasos (TOTP), límite de intentos, aislamiento entre
  negocios, alta/edición/baja de negocios, «Mi cuenta» (perfil, contraseña,
  exportar datos, eliminar cuenta), consentimiento de datos (ley chilena) e
  interfaz completa.
- **Mes 2 — Semana 5 (carga de archivos):** subir Excel/CSV, validarlo,
  guardarlo en disco con hash, registrar la importación y detectar columnas.
- **Mes 2 — Semana 6 (limpieza / ETL):** el servicio de análisis limpia el
  archivo y carga las ventas al modelo analítico (`fact_ventas` + dimensiones).

**Falta:** el motor de indicadores (Semana 7), el panel con gráficos (Semana 8)
y los agentes de IA (Mes 3).

> **ETL** = *Extract, Transform, Load* (extraer, transformar, cargar). Tomar
> datos «sucios» de una fuente (un Excel), limpiarlos y darles forma, y
> guardarlos en la estructura definitiva donde se van a consultar.

---

## 2. Cómo se usa la plataforma

Recorrido de un usuario nuevo:

1. **Registro** (`/acceso/registro`): nombre, correo, clave (mínimo 8) y aceptar
   la política de privacidad. Al enviar, queda con la sesión iniciada.
2. **Crear un negocio** (`/negocios`): solo el nombre es obligatorio; sector,
   rubro, tamaño, región, comuna, año de inicio y moneda son opcionales y ayudan
   al análisis y a las predicciones.
3. **Abrir el negocio**: al pulsar una tarjeta, ese negocio pasa a ser el
   «activo» y se va al **Resumen** (`/panel`). La barra superior lo muestra.
4. **Subir datos** (`/importar`): arrastrar un `.csv`, `.xlsx` o `.xls`. Aparece
   la **pantalla de resultado** con las columnas detectadas y una vista previa.
5. **Procesar y cargar**: un botón lanza el ETL. Al terminar dice cuántas ventas
   se cargaron y cuántas filas se descartaron.
6. **Asistente** (`/asistente`): módulo del menú con tres pestañas — Hallazgos,
   Predicciones, Conversación. Hoy muestra ejemplos; los datos reales llegan en
   el Mes 3.
7. **Mi cuenta** (menú del avatar): editar perfil, cambiar contraseña, activar
   la verificación en dos pasos, descargar todos mis datos, eliminar la cuenta.

### Usuario de demostración

El script `npm run datos-iniciales` crea siempre (sin duplicar; usa *upsert*):

| Dato | Valor |
|---|---|
| Correo | `demo@iviasense.local` |
| Contraseña | `demo12345` |
| Negocio | «Tienda de ejemplo» (sector Comercio) |
| Datos de muestra | calendario 2023–2027 (1826 días), 3 productos y 15 ventas en `analitica` |

---

## 3. Las cuatro piezas y cómo se conectan

| Pieza | Tecnología | Responsabilidad | Puerto |
|---|---|---|---|
| **Web** | React + Vite + TypeScript | La interfaz que ve el dueño. | `5173` |
| **Servidor** | Node + Express + TypeScript + Prisma | La API. Cuentas, sesiones, negocios, subida de archivos, seguridad. **Es el único que habla con la base de datos** (salvo el ETL). | `4000` |
| **Análisis** | Python + FastAPI + Pandas + SQLAlchemy | Limpieza de datos (ETL) y, en el Mes 3, los agentes de IA. | `8000` |
| **PostgreSQL** | Base de datos relacional | Guarda todo en disco. | `5432` |

> **API** (*Application Programming Interface*): el conjunto de «direcciones»
> (endpoints) que el servidor ofrece para que otro programa —la web— pida o
> envíe datos. Cada endpoint tiene un método (`GET` leer, `POST` crear, `PATCH`
> modificar, `DELETE` borrar) y una ruta (`/api/negocios`).

### Cómo viaja una petición (ejemplo: «Crear negocio»)

```
1. La web llama al servidor con el token de acceso en la cabecera.
   POST /api/negocios   Authorization: Bearer <token>
   { "nombre": "Cafetería Central", "sector": "Comercio" }
2. Vite (dev) reenvía /api al servidor Node (localhost:4000).
3. En el servidor la petición pasa por una cadena de middlewares:
   helmet        -> cabeceras de seguridad
   cors          -> solo orígenes de la lista blanca
   express.json  -> lee el cuerpo JSON (máx. 1 MB)
   cookieParser  -> lee la cookie de refresco
   autenticado   -> valida el token, carga req.usuario
4. El manejador de la ruta valida los datos (Zod) y llama al servicio.
5. El servicio usa Prisma para escribir en PostgreSQL (en una transacción).
6. Se registra la acción en "auditoria" e "historial_negocio".
7. Respuesta 201 con el negocio creado. Si algo falla, el "manejador central
   de errores" responde un JSON de error uniforme.
```

> **Middleware**: una función que se ejecuta *antes* del código de la ruta.
> Puede mirar o modificar la petición, cortarla (devolver un error) o dejarla
> pasar (`next()`). Se encadenan: la petición atraviesa todos en orden.

### La conexión entre el servidor y el análisis

Solo hay **un** punto de contacto: cuando el dueño pulsa «Procesar y cargar», el
servidor Node hace un `POST` a `ANALISIS_URL/etl/ejecutar` con la cabecera
`X-Token-Servicios: <TOKEN_ENTRE_SERVICIOS>`. El servicio de análisis comprueba
ese token antes de hacer nada. El navegador nunca habla con el servicio de
análisis directamente.

---

## 4. Mapa del repositorio

**Monorepo** (un repositorio con varios proyectos) con *workspaces* de npm para
la parte JavaScript.

### `aplicaciones/web/` — interfaz (React)

| Ruta | Contiene |
|---|---|
| `codigo/aplicacion/App.tsx` | Las rutas de la web (react-router): páginas públicas y páginas privadas dentro del marco. |
| `codigo/paginas/` | Una carpeta por pantalla: `Inicio`, `acceso/`, `negocios/`, `panel/`, `importar/`, `asistente/`, `cuenta/`, `privacidad/`. |
| `codigo/componentes/` | Piezas reutilizables: `Disposicion` (barra superior), `Formulario` (Campo, Botón, Selector), `FormularioNegocio`, `RutaProtegida`, `Cargando`. |
| `codigo/contexto/SesionContexto.tsx` | Estado global de sesión: usuario, negocios, negocio activo, iniciar/cerrar sesión. |
| `codigo/utilidades/cliente-api.ts` | Función `pedir()`: añade el token, renueva y reintenta ante un 401, gestiona errores. Admite `FormData` (subida de archivos). |
| `codigo/estilos/global.css` | Sistema visual (Tailwind 4 + tokens). Tema claro con toques verdinegros. |

### `aplicaciones/servidor/` — API (Node + Express)

| Ruta | Contiene |
|---|---|
| `codigo/principal.ts` | Punto de entrada: crea el servidor y lo pone a escuchar; cierre ordenado con Ctrl+C. |
| `codigo/aplicacion/servidor.ts` | Arma Express con los middlewares de seguridad. Se separa para poder probarlo sin abrir un puerto. |
| `codigo/aplicacion/rutas.ts` | Une todos los routers bajo `/api`. |
| `codigo/configuracion/entorno.ts` | Lee y valida las variables de entorno con Zod al arrancar. Si falta algo obligatorio fuera de desarrollo, no arranca. |
| `codigo/comun/errores.ts` | Clases de error con código corto y estado HTTP: `ErrorNoAutenticado` (401), `ErrorSinPermiso` (403), `ErrorNoEncontrado` (404), `ErrorConflicto` (409), `ErrorDatosInvalidos` (422), `ErrorDemasiadosIntentos` (429), `ErrorRequiere2FA`. |
| `codigo/comun/manejador-errores.ts` | El manejador central: convierte cualquier error en `{ error: { codigo, mensaje } }`. Nunca filtra detalles internos. |
| `codigo/comun/auditoria.ts` | `registrarAuditoria()`, `registrarHistorial()`, `ipDe()`. Si fallan, solo avisan en el log; nunca rompen la operación. |
| `codigo/comun/middlewares/` | `autenticado` (valida el token de acceso), `negocio-propio` (el negocio es del usuario), `limite-peticiones` (freno por IP en memoria). |
| `codigo/base-de-datos/cliente.ts` | El cliente único de Prisma para toda la app. |
| `codigo/modulos/acceso/` | Registro, inicio, refresco, cierre, «yo», perfil, contraseña, 2FA, exportar, eliminar cuenta. Ficheros: `acceso.rutas`, `acceso.servicio`, `acceso.esquemas` (Zod), `tokens`, `contrasenas` (Argon2id), `intentos` (límite), `dos-factores` (TOTP). |
| `codigo/modulos/negocios/` | CRUD de negocios. `negocios.rutas`, `negocios.servicio`, `negocios.esquemas`. |
| `codigo/modulos/importaciones/` | Subida de archivos y disparo del ETL. `importaciones.rutas`, `importaciones.servicio`, `almacenamiento` (guardar en disco + hash), `lectura` (leer CSV/Excel para la vista previa). |
| `codigo/modulos/estado/` | `/api/estado` (salud) y `/api/estado/resumen` (conteos, solo desarrollo). |
| `prisma/schema.prisma` | La definición de toda la base de datos: modelos, campos, relaciones, los dos esquemas. |
| `prisma/migrations/` | El SQL versionado que crea/actualiza las tablas. Una carpeta por migración. |
| `prisma/datos-iniciales.ts` | Crea el calendario, el usuario demo, su negocio y ventas de muestra. |
| `pruebas/` | Vitest + Supertest: `tokens`, `dos-factores`, `acceso`, `importaciones`, `estado`. |

### `aplicaciones/analisis/` — servicio de datos (Python)

| Ruta | Contiene |
|---|---|
| `codigo/api/principal.py` | La app FastAPI. Rutas `/estado` y `POST /etl/ejecutar` (protegida con el token entre servicios). |
| `codigo/nucleo/configuracion.py` | Lee el `.env` de la raíz. Expone `url_sqlalchemy` (adapta la URL a psycopg 3) y `carpeta_almacenamiento_abs`. |
| `codigo/etl/bd.py` | El motor de SQLAlchemy (una conexión reutilizable). |
| `codigo/etl/mapeo.py` | Adivina qué columna del usuario es `fecha`, `producto`, `cantidad`, `precio`, `costo`, `descuento` o `total`, por sinónimos y normalización del nombre. |
| `codigo/etl/limpieza.py` | Convierte texto a número (`"1.234,56"`, `"$1.500"`) y a fecha (día/mes/año e ISO). Calcula la clave de tiempo `AAAAMMDD`. |
| `codigo/etl/proceso.py` | El orquestador `ejecutar_etl(id_importacion)`: lee, mapea, limpia, carga y registra el resultado. |
| `pruebas/test_etl.py` | Pruebas del mapeo y de la limpieza (sin base de datos). |
| `requisitos.txt` | fastapi, uvicorn, pandas, SQLAlchemy, psycopg, openpyxl, pytest. |

### Otras carpetas

| Ruta | Contiene |
|---|---|
| `compartido/tipos/` | Tipos TypeScript que comparten la web y el servidor (formas de las respuestas de la API). Una sola definición evita que se desincronicen. |
| `docker/` | Un `Dockerfile` por servicio. |
| `docker-compose.yml` | Orquesta los 5 contenedores (BD, visor Adminer, servidor, web, análisis). |
| `documentacion/` | Decisiones (0001–0009), modelo de datos, guía de ejecución, `api.md`, `proteccion-de-datos.md`, este documento. |
| `almacenamiento/` | (No se sube a Git.) Donde el servidor deja los archivos subidos, en subcarpetas por negocio. |
| `.env` | Configuración local: contraseñas, URLs, secretos de token. Privado. |
| `package.json` (raíz) | Los comandos: `preparar`, `local`, `migrar`, `datos-iniciales`, `pruebas`, `revisar-tipos`. |

---

## 5. La base de datos: conceptos

Un solo servidor **PostgreSQL**, una sola base `iviasense`, y dentro **dos
esquemas**.

> **Esquema** (en PostgreSQL): una «carpeta» dentro de la base que agrupa
> tablas. Aquí hay dos: `gestion` (lo operativo) y `analitica` (lo preparado
> para consultar rápido). Una tabla se nombra `esquema.tabla`, p. ej.
> `gestion.usuarios`.

### Prisma y las migraciones

> **Prisma** es el *ORM* del servidor: una librería que traduce código
> TypeScript a SQL. En vez de `SELECT * FROM ...` se escribe
> `prisma.usuario.findUnique(...)`, con tipos y autocompletado. El diseño de la
> base vive en `schema.prisma`.

> **Migración**: un archivo `.sql` con los cambios para llevar la base de una
> versión a la siguiente (crear una tabla, añadir una columna…). Se guardan en
> `prisma/migrations/` y se aplican en orden con `npm run migrar`
> (`prisma migrate deploy`). Así cualquiera obtiene la misma estructura.

Migraciones aplicadas: la inicial (todas las tablas), `mfa_y_consentimiento`
(2FA + fecha de consentimiento), `datos_negocio_y_usuario` (más campos de
negocio + teléfono/dirección), y `etl_procesado` (la marca
`importaciones.procesado`).

**Detalle:** el usuario `iviasense` de PostgreSQL local no puede crear la «base
de sombra» que necesita `prisma migrate dev`, así que las migraciones nuevas se
escriben a mano en su carpeta y se aplican con `prisma migrate deploy`, que no
necesita base de sombra.

### Por qué dos modelos

- **Relacional / operativo (`gestion`):** normalizado, sin datos repetidos, todo
  enlazado por identificadores. Es la **fuente de verdad**. Bueno para escribir
  con seguridad y sin contradicciones.
- **Estrella / OLAP (`analitica`):** una tabla de **hechos** (cada línea de
  venta) rodeada de tablas de **dimensiones** (tiempo, negocio, producto). Bueno
  para **sumar y agrupar** millones de filas rápido, que es lo que hará el panel.

> **OLAP** (*Online Analytical Processing*): consultas de análisis —totales,
> promedios, comparativas por periodo—, en contraste con OLTP (transacciones del
> día a día: crear un usuario, editar un negocio).

### Identificadores

Casi todas las claves primarias son texto generado con **cuid** (un id corto,
único y ordenable, tipo `cmtg0yr5m0006ve...`), no números autoincrementales. Lo
pone Prisma al crear la fila. En el modelo analítico, cuando inserta el ETL
desde Python, se usan ids `uuid4` en hexadecimal (Prisma no está en medio).

---

## 6. Modelo relacional — esquema `gestion`

13 tablas. Casi todas llevan `id_negocio` (directo o por relación) para el
aislamiento.

### Identidad y acceso

| Tabla | Para qué | Campos principales |
|---|---|---|
| `usuarios` | Las personas que entran (los dueños). | id, nombre, correo (único), clave_hash, rol_general (`normal`/`soporte`), estado, fecha_creacion, intentos_fallidos, bloqueado_hasta, mfa_activo, mfa_secreto, fecha_consentimiento, telefono, direccion |
| `sesiones` | Tokens de refresco activos, para poder revocarlos. | id, id_usuario, hash_token (único), dispositivo, ip, fecha_creacion, fecha_expira, revocada |
| `intentos_login` | Cada intento de inicio de sesión, con IP. Auditoría y análisis de ataques. | id, correo, ip, exito, fecha |
| `negocios` | Cada negocio. Pertenece a un solo dueño. | id, **id_propietario**, nombre, sector, area, tamano, region, comuna, anio_inicio, moneda, descripcion, fecha_creacion, estado, configuracion (JSON) |

### Fuentes y archivos

| Tabla | Para qué | Campos principales |
|---|---|---|
| `fuentes` | Orígenes de datos de un negocio (Excel, CSV, BD). Aún sin usar en la interfaz. | id, id_negocio, tipo_fuente, nombre, conexion, descripcion, estado |
| `archivos` | Cada archivo subido: nombre original, formato, tamaño, dónde quedó y su hash. | id, id_negocio, id_fuente, nombre, formato, tamano, ubicacion, hash, fecha_carga, estado (`cargado`/`procesado`/`error`) |
| `importaciones` | Cada intento de cargar un archivo a la base. | id, id_archivo, fecha_inicio, fecha_fin, estado (`pendiente`/`en_curso`/`completado`/`error`), registros_totales, registros_validos, registros_error, **procesado**, observaciones |
| `datos_en_bruto` | Filas del archivo tal cual llegaron, una fila por celda. *Staging* del ETL y trazabilidad. | id, id_importacion, fila, columna, valor_original, tipo_detectado (`numero`/`fecha`/`texto`/`vacio`), estructura (JSON), error, fecha_creacion |

### Procesos, historial y auditoría

| Tabla | Para qué | Campos principales |
|---|---|---|
| `procesos` | Seguimiento de trabajos de fondo (ETL, y en el futuro predicciones). | id, id_negocio, tipo_proceso (`etl`), descripcion, estado, fecha_ejecucion, resultado (JSON), observaciones |
| `historial_negocio` | Línea de tiempo visible dentro de un negocio. | id, id_negocio, evento, descripcion, fecha |
| `auditoria` | Quién hizo qué y desde dónde, en toda la plataforma. Append-only. | id, id_usuario (a `NULL` si se borra el usuario), accion, entidad_afectada, id_entidad, fecha, ip_origen, detalles (JSON) |

### Chat (tablas creadas; se usan en el Mes 3)

| Tabla | Para qué | Campos principales |
|---|---|---|
| `conversaciones` | Un hilo de chat de un usuario en un negocio. | id, id_negocio, id_usuario, titulo, fecha_creacion |
| `mensajes` | Cada mensaje del hilo. | id, id_conversacion, autor (`usuario`/`ia`), contenido, herramientas_usadas (JSON), fecha |

### Relaciones y borrado en cascada

Un `usuario` tiene muchos `negocios` (por `id_propietario`). Un `negocio` tiene
muchos `archivos`; un `archivo` tiene muchas `importaciones`; una `importacion`
tiene muchos `datos_en_bruto`. Casi todas estas relaciones son **ON DELETE
CASCADE**: al borrar un negocio se borran sus archivos, y con ellos sus
importaciones y datos en bruto. Al borrar un usuario se borran sus negocios (y
todo lo que cuelga), sus sesiones y conversaciones; en `auditoria` el
`id_usuario` queda en `NULL` (el registro se conserva anonimizado).

---

## 7. Modelo analítico — esquema `analitica` (estrella)

Cuatro tablas: una de hechos y tres de dimensiones. `fact_ventas` en el centro,
unida a `dim_tiempo`, `dim_producto` y `dim_negocio`.

| Tabla | Qué es | Campos |
|---|---|---|
| `dim_tiempo` | El calendario. Única dimensión compartida entre negocios. Se llena al inicializar (2023–2027). | id_tiempo (entero `AAAAMMDD`, p. ej. `20250102`), fecha, dia, mes, trimestre, ano, semana, es_fin_de_semana, es_feriado |
| `dim_negocio` | Copia del negocio para el análisis. Misma clave que `gestion.negocios`. | id_negocio, nombre, sector, region, tamano, fecha_inicio, estado |
| `dim_producto` | Catálogo de productos de cada negocio. Único por `(id_negocio, nombre)`. | id_producto, id_negocio, nombre, categoria, subcategoria, marca, unidad_medida, descripcion |
| `fact_ventas` | El hecho principal: una fila por línea de venta. | id_venta, id_tiempo → dim_tiempo, id_negocio → dim_negocio, id_producto → dim_producto, cantidad, precio_unitario, descuento, **ingreso**, costo, **margen**, impuesto |

> **Tabla de hechos**: guarda *eventos medibles* (una venta) con sus números
> (cantidad, ingreso) y referencias a las dimensiones. **Tabla de dimensión**:
> guarda el *contexto* para agrupar y filtrar (qué producto, qué día, qué
> negocio). «Ventas de cafés en marzo» = sumar `fact_ventas` filtrando por
> `dim_producto` y `dim_tiempo`.

### Sincronización

`gestion.negocios` es el maestro; `analitica.dim_negocio` es una copia. Se
sincroniza al crear o editar un negocio (el servidor Node) y el ETL se asegura
de que exista antes de insertar ventas. `dim_producto` y `fact_ventas` las llena
solo el ETL.

---

## 8. Backend: acceso y sesiones

Módulo `codigo/modulos/acceso/`. Todas las entradas se validan con **Zod** (una
librería que comprueba la forma de los datos; si no cuadra, error 422).

### El modelo de sesión

> **Token de acceso**: un **JWT** (JSON Web Token) firmado con HS256. Contiene
> `{ sub: idUsuario }` y una caducidad. Dura **15 minutos**. Viaja en
> `Authorization: Bearer …`. El servidor lo verifica *sin* consultar la base
> (solo firma y fecha).

> **Token de refresco**: una cadena aleatoria opaca (no es un JWT). Dura **30
> días**. Viaja en una **cookie** `httpOnly` (el JS de la web no puede leerla),
> `SameSite=Strict` (anti-CSRF), ruta `/api/acceso`. En la base solo se guarda
> su **hash SHA-256**, en `sesiones`.

**Rotación:** cada vez que se usa el token de refresco (`/acceso/refresco`) se
revoca el anterior y se entrega uno nuevo. Al cambiar la contraseña se revocan
todas las demás sesiones.

### `POST /api/acceso/registro`

Cuerpo: `{ nombre, correo, clave, consentimiento: true }`.

Qué hace: comprueba que el correo no exista → cifra la clave con **Argon2id** →
crea el `usuario` con `fecha_consentimiento = ahora` → abre una sesión → registra
`registro` en auditoría → responde `{ usuario, tokenAcceso, duracionAcceso }` y
deja la cookie de refresco.

- **Flujo correcto:** `{ nombre:"Ana", correo:"ana@x.cl", clave:"clave-larga",
  consentimiento:true }` → `200`, recibe el token, la web lo guarda en memoria y
  navega a `/negocios`.
- **Flujo con errores:** sin `consentimiento` → `422`; clave < 8 → `422`; correo
  ya registrado → `409 conflicto`; más de 10 registros/min desde la misma IP →
  `429 demasiados_intentos`.

### `POST /api/acceso/inicio`

Cuerpo: `{ correo, clave, codigo2fa? }`. Pasos: buscar usuario → ¿cuenta
bloqueada? → ¿estado activo? → verificar la clave (Argon2id, tiempo constante) →
si `mfa_activo`, verificar el código TOTP → limpiar el contador de fallos →
registrar el intento (éxito) → abrir sesión.

- **Flujo correcto:** clave correcta y (si aplica) código de 6 dígitos válido →
  `200` con token. Se registra `inicio_sesion` en auditoría y una fila
  `exito=true` en `intentos_login`.
- **Flujo con errores:**
  - Correo no existe o clave incorrecta → `401 no_autenticado` con **el mismo
    mensaje** («Correo o clave incorrectos»). Se suma un fallo a
    `usuarios.intentos_fallidos`.
  - 5 fallos seguidos → `bloqueado_hasta` = ahora + 15 min; los siguientes → `429`.
  - Cuenta con 2FA y falta el código → `401` con código `requiere_2fa`; la web
    muestra el campo del código y reintenta.
  - Código 2FA incorrecto → `401` «Código de verificación incorrecto».

### `POST /api/acceso/refresco`

Sin cuerpo; usa la cookie. Busca la sesión por el hash del token, comprueba que
no esté revocada ni caducada, y en una **transacción** revoca la vieja y crea
una nueva. Devuelve un token de acceso nuevo. Cookie no válida → `401` y la web
lleva a iniciar sesión.

### `POST /api/acceso/cierre`

Marca la sesión como `revocada` y borra la cookie. Siempre responde `204`.

### `GET /api/acceso/yo`

Requiere token. Devuelve `{ usuario, negocios }` — el usuario público (sin clave
ni secreto) y la lista de sus negocios. La web lo llama al cargar y tras iniciar
sesión.

### Los middlewares de seguridad

**`autenticado`** — Lee `Authorization: Bearer <token>` → verifica firma y
caducidad (algoritmo fijado a HS256) → carga el usuario de la base → si no
existe o no está activo, corta con `401` → si va bien, pone `req.usuario` y
llama a `next()`.

**`negocioPropio`** — Se usa *después* de `autenticado`, en las rutas con
`:idNegocio`. Busca el negocio; si no existe **o** su `id_propietario` no es
`req.usuario.id`, devuelve `404` — **el mismo error en ambos casos**, para no
revelar la existencia de negocios ajenos. Si va bien, pone `req.negocio`. **Es
el único sitio donde se aplica el aislamiento entre negocios.**

**`limitePorIp`** — Un contador en memoria (ventana fija) por IP. Se aplica a
`/acceso/registro`, `/acceso/inicio`, `/acceso/clave` y a las rutas de 2FA. Al
superar el máximo → `429`. **Limitación conocida:** se reinicia al reiniciar el
servidor y no sirve con varias instancias; en el Mes 4 se moverá a Redis.

---

## 9. Backend: verificación en dos pasos (2FA)

Módulo `codigo/modulos/acceso/dos-factores.ts`, con `otplib` + `qrcode`. Es
**TOTP**: códigos de 6 dígitos que cambian cada 30 s, compatibles con Google
Authenticator, Authy, 1Password, etc.

> **TOTP** (*Time-based One-Time Password*): a partir de un *secreto* compartido
> (guardado en `usuarios.mfa_secreto`) y la hora actual, tanto la app del
> teléfono como el servidor calculan el mismo código de 6 dígitos. Si coinciden,
> la persona tiene el teléfono.

| Endpoint | Qué hace |
|---|---|
| `POST /api/acceso/2fa/iniciar` | Genera un secreto *pendiente* (lo guarda en `mfa_secreto`, pero `mfa_activo` sigue en `false`). Devuelve `{ secreto, uri, qr }`: la clave base32, el enlace `otpauth://` y una imagen QR (data URI). |
| `POST /api/acceso/2fa/activar` | Cuerpo `{ codigo }`. Verifica el código contra el secreto pendiente (tolerancia de un paso atrás y adelante). Si es correcto, `mfa_activo = true`. |
| `POST /api/acceso/2fa/desactivar` | Cuerpo `{ codigo }`. Exige un código válido; `mfa_activo = false` y borra el secreto. |

- **Flujo correcto:** «Mi cuenta» → Activar → aparece el QR → el usuario lo
  escanea → escribe el código → `204`, `mfa_activo = true`. Desde el siguiente
  inicio de sesión se pide el código.
- **Flujo con errores:** activar sin haber llamado antes a `iniciar` → `422`
  «Primero genera un código QR»; código incorrecto o caducado → `401`; ya está
  activo → `409` al iniciar de nuevo.

**Pendiente:** códigos de respaldo de un solo uso (por si se pierde el teléfono).

---

## 10. Backend: negocios

Módulo `codigo/modulos/negocios/`. Cada negocio pertenece a una sola persona.
Todas las rutas exigen sesión; las que tocan un negocio concreto pasan por
`negocioPropio`.

| Endpoint | Qué hace |
|---|---|
| `GET /api/negocios` | Lista los negocios de la persona (por fecha de creación). |
| `POST /api/negocios` | Crea un negocio a su nombre. En una **transacción**: inserta en `gestion.negocios` y crea la copia en `analitica.dim_negocio`. Cuerpo: `{ nombre, sector?, area?, tamano?, region?, comuna?, anioInicio?, moneda?, descripcion? }`. Solo `nombre` es obligatorio. |
| `GET /api/negocios/:idNegocio` | Datos del negocio. |
| `PATCH /api/negocios/:idNegocio` | Edita cualquier campo. Sincroniza `dim_negocio`. |
| `DELETE /api/negocios/:idNegocio` | En una **transacción**: borra `fact_ventas`, `dim_producto` y `dim_negocio` de ese negocio, y luego el negocio (arrastra en cascada archivos, importaciones, datos en bruto, historial, procesos, conversaciones). |

- **Flujo correcto:** crear con `{ nombre:"Panadería La Espiga", region:"Biobío",
  anioInicio:2019 }` → `201`. En `analitica.dim_negocio` queda la fila con
  `fecha_inicio = 2019-01-01`. Se registra `crear_negocio` en auditoría y
  `negocio_creado` en el historial.
- **Flujo con errores:** `tamano` fuera de la lista (`1-5`, `6-20`, `21-50`,
  `51+`) → `422`; `anioInicio` futuro o < 1900 → `422`; editar o borrar un
  negocio de otra persona → `404`; PATCH con cuerpo vacío → `422` «No hay nada
  que actualizar».

---

## 11. Backend: cuenta y datos personales

| Endpoint | Qué hace |
|---|---|
| `PATCH /api/acceso/perfil` | `{ nombre?, correo?, telefono?, direccion? }`. Si cambia el correo, comprueba que no lo tenga otra persona (`409` si sí). |
| `POST /api/acceso/clave` | `{ claveActual, claveNueva }`. Verifica la actual (Argon2id) → guarda el hash de la nueva → **revoca todas las demás sesiones** (deja la actual). Con límite por IP. |
| `GET /api/acceso/exportar` | Devuelve un JSON con *todo* lo que la plataforma guarda de la persona: perfil, negocios, sesiones (metadatos) y auditoría. Con `Content-Disposition: attachment`. Es el **derecho de acceso / portabilidad**. |
| `DELETE /api/acceso/cuenta` | Registra primero `eliminar_cuenta` en auditoría, y luego borra el usuario (en cascada; la auditoría queda anonimizada). Es el **derecho de supresión**. |

- **Flujo correcto:** cambiar la contraseña → `204`; el usuario sigue con su
  sesión actual pero cualquier otro dispositivo queda fuera. Descargar mis datos
  → el navegador guarda `mis-datos-iviasense.json`.
- **Flujo con errores:** contraseña actual incorrecta → `401`; nueva clave < 8 →
  `422`; fuerza bruta sobre la clave actual → `429` por el límite por IP.

---

## 12. Backend: subir un archivo (Semana 5)

Módulo `codigo/modulos/importaciones/`. La subida es `multipart/form-data` con
el campo `archivo`, gestionada por **multer** en memoria (límite 10 MB, 1
archivo).

### `POST /api/negocios/:idNegocio/importaciones`

Pasos en `importaciones.servicio.ts` → `crearImportacion()`:

1. **Validar la extensión**: `.csv`, `.xlsx` o `.xls`. Si no → `422`.
2. **Hash**: `SHA-256` del contenido → nombre de archivo y huella (detectar
   duplicados en el futuro).
3. **Guardar en disco**: `<CARPETA_ALMACENAMIENTO>/<idNegocio>/<hash>.<ext>`. La
   carpeta se crea si no existe.
4. **Registrar**: una fila en `gestion.archivos` (nombre original, formato,
   tamaño, ubicación relativa, hash) y una en `gestion.importaciones` con
   `estado = en_curso`.
5. **Leer** con `lectura.ts`: CSV como texto plano (detectando el delimitador
   `,`/`;` y respetando comillas), Excel con SheetJS. Se obtienen las `columnas`
   (cabecera) y las `filas`.
6. **Validar el contenido**: si no hay columnas o no hay filas → `estado = error`
   y se anota el motivo.
7. **Volcar una muestra**: las primeras 200 filas van a `gestion.datos_en_bruto`,
   **una fila por celda**, con `valor_original` y `tipo_detectado` adivinado
   (`numero`/`fecha`/`texto`/`vacio`).
8. **Cerrar**: `estado = completado`, `registros_totales` = nº de filas,
   `archivos.estado = procesado`. Se registra `subir_archivo` en auditoría y
   `archivo_subido` en el historial.

La respuesta es el **detalle**: `{ id, archivo, formato, tamano, estado,
registrosTotales, procesado:false, columnas, muestra, observaciones }`. La
`muestra` del detalle se obtiene **releyendo el archivo del disco** (no de
`datos_en_bruto`), para poder mostrar hasta 50 filas.

| Otros endpoints | Qué hacen |
|---|---|
| `GET .../importaciones` | Historial del negocio (más reciente primero), con estado y contadores. |
| `GET .../importaciones/:id` | El detalle con columnas y vista previa. |

- **Flujo correcto:** sube `ventas-enero.csv` con cabecera
  `fecha;producto;cantidad;precio` y 40 filas → `201`, `estado = completado`, 4
  columnas, 40 filas, 160 celdas en `datos_en_bruto`.
- **Flujo con errores:** sube un `.txt`/`.pdf` → `422` «Formato no admitido»;
  archivo > 10 MB → `413 archivo_invalido` (lo corta multer); archivo vacío o
  solo con cabecera → `estado = error`, «No se pudo leer el archivo»; subir a un
  negocio ajeno → `404`.

---

## 13. Backend: limpieza y carga — ETL (Semana 6)

Dos partes: el servidor Node **orquesta**, el servicio de análisis **ejecuta**.

### La parte Node — `POST /api/negocios/:idNegocio/importaciones/:id/procesar`

En `importaciones.servicio.ts` → `procesarImportacion()`: si ya está
`procesado`, devuelve el detalle sin hacer nada (**idempotente**). Si el
`estado` no es `completado`, corta con `422`. Si todo va bien:

```js
fetch(ANALISIS_URL + "/etl/ejecutar", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "X-Token-Servicios": config.tokenEntreServicios
  },
  body: JSON.stringify({ id_importacion: id })
})
```

Si el `fetch` falla (servicio caído) → `422` «No se pudo contactar con el
servicio de análisis». Si responde ≠ 2xx → `422` con el código. Al terminar,
relee el detalle (ahora con `procesado:true` y los contadores) y registra
`procesar_importacion` en auditoría.

> **Idempotente**: llamar a la operación una o varias veces produce el mismo
> resultado. Aquí, pulsar «Procesar» dos veces no duplica las ventas.

### La parte Python — `codigo/etl/proceso.py → ejecutar_etl()`

1. **Comprobar el token** (`X-Token-Servicios`). Si no cuadra → `401`.
2. **Buscar la importación y el archivo** con una consulta que une
   `gestion.importaciones` y `gestion.archivos` para obtener `id_negocio`,
   `ubicacion` y `formato`.
3. **Leer el archivo** de `<carpeta_almacenamiento>/<ubicacion>`:
   `pd.read_csv(sep=None)` (pandas adivina el delimitador) o `pd.read_excel`.
   Todo como texto (`dtype=str`) para no perder nada.
4. **Mapear columnas** (`mapeo.py`): se normaliza cada nombre (minúsculas, sin
   tildes, sin signos) y se busca contra listas de sinónimos:

   | Concepto | Nombres que reconoce |
   |---|---|
   | `fecha` | fecha, date, día, fecha venta, fecha de venta, emisión |
   | `producto` | producto, artículo, item, descripción, sku, detalle |
   | `cantidad` | cantidad, cant, qty, unidades, cantidad vendida |
   | `precio` | precio, precio unitario, valor unitario, precio venta |
   | `costo` | costo, costo unitario, coste, cost |
   | `descuento` | descuento, dcto, desc, rebaja |
   | `total` | total, monto, importe, subtotal, venta total |

   Obligatorios: `fecha`, `producto`, `cantidad` y (`precio` **o** `total`). Si
   falta alguno → error de la importación con el detalle de qué columnas no se
   encontraron.
5. **Limpiar y transformar** fila a fila (`limpieza.py`):
   - **Números:** `"1.234,56" → 1234.56`; `"$ 1.500" → 1500.0` (si tras el punto
     hay grupos de 3 dígitos, es separador de miles, típico en CLP); `"2,5" → 2.5`.
   - **Fechas:** `"02/01/2025"` se interpreta día/mes/año (es-CL) → 2 de enero;
     `"2025-03-15"` como ISO. Si no se puede → la fila se descarta.
   - **Clave de tiempo:** `date(2025,1,2) → 20250102`.
   - Si falta `precio` pero hay `total`: `precio = (total + descuento) / cantidad`.
   - **Cálculos:** `ingreso = total` si viene, si no `cantidad × precio −
     descuento`. `costo (fila) = costo_unitario × cantidad`. `margen = ingreso −
     costo`.
   - Una fila se **descarta** (suma a `registros_error`) si no tiene fecha
     válida, o no tiene producto, o no tiene cantidad/precio, o su fecha cae
     fuera del calendario cargado (`dim_tiempo`, 2023–2027).
6. **Cargar**, todo en una **transacción**:
   - `_asegurar_dim_negocio`: `INSERT ... SELECT ... FROM gestion.negocios ...
     ON CONFLICT DO NOTHING`.
   - `_cargar_productos`: por cada producto distinto, `INSERT INTO
     analitica.dim_producto ... ON CONFLICT (id_negocio, nombre) DO NOTHING`;
     luego `SELECT` para el mapa `nombre → id_producto`.
   - `_cargar_hechos`: `INSERT` en `analitica.fact_ventas` una fila por venta
     válida (con `id_venta` = uuid). Las de `id_tiempo` fuera del calendario se
     saltan aquí también.
7. **Registrar el resultado** (`_marcar_ok`):
   - `UPDATE gestion.importaciones SET estado='completado', procesado=true,
     registros_validos=N, registros_error=M, observaciones='N ventas
     cargadas...'`.
   - `INSERT INTO gestion.procesos` (tipo `etl`, estado `completado`,
     `resultado` = JSON con las columnas usadas y los contadores).

- **Flujo correcto (ejemplo real):** CSV con
  `Fecha venta;Producto;Cant.;Precio unitario;Costo;Descuento` y 6 filas, una
  sin fecha. Resultado: **5 ventas cargadas, 1 descartada**. En `dim_producto`
  quedan 4 productos (uno aparecía dos veces y se dedupe). En `fact_ventas`, la
  fila «Té verde, cant 5, precio 2.490, dcto 490» → `ingreso = 5×2490 − 490 =
  11960`, `costo = 1.200×5 = 6000`, `margen = 5960`.
- **Flujo con errores:** el servicio de análisis apagado → «No se pudo contactar
  con el servicio de análisis»; el archivo sin columna reconocible de producto →
  `importacion.estado='error'`, `procesos` con estado `error` y detalle «No se
  pudieron identificar las columnas: producto»; todas las fechas fuera de
  2023–2027 → 0 ventas cargadas; cualquier fallo inesperado → se captura, se
  marca la importación en `error` y se registra en `procesos`; el archivo en
  disco no se borra.

---

## 14. Cómo se organizan y trabajan los Excel importados

### Dónde viven

El archivo original se guarda **en disco**, nunca dentro de la base de datos.
Ruta: `<raíz del repo>/almacenamiento/<id_negocio>/<sha256>.<ext>`.

```
almacenamiento/
  cmtf.../                          ← una carpeta por negocio
    9af3b1e2c8...d41.csv            ← el archivo, con su hash como nombre
    0b12cc90ab...7fe.xlsx
```

El hash como nombre evita colisiones y permite detectar «este archivo ya se
había subido». La **ruta relativa** (`cmtf.../9af3....csv`) se guarda en
`gestion.archivos.ubicacion`. Los dos servicios (Node y Python) resuelven
`CARPETA_ALMACENAMIENTO` desde la raíz del repo, así que apuntan a la misma
carpeta aunque arranquen desde directorios distintos.

### Qué se guarda en la base y para qué

| Sitio | Qué contiene | Para qué |
|---|---|---|
| Disco | El archivo original, intacto. | Volver a procesarlo, auditoría, descarga futura. |
| `gestion.archivos` | Metadatos: nombre, formato, tamaño, hash, ubicación, estado. | Listar, encontrar, saber si ya se procesó. |
| `gestion.importaciones` | El intento de carga: estado, contadores, observaciones, `procesado`. | La pantalla de resultado y el historial. |
| `gestion.datos_en_bruto` | Una muestra (200 filas) del archivo, celda por celda, con el tipo adivinado. | Trazabilidad y punto de partida del ETL. |
| `analitica.fact_ventas` + `dim_*` | Las ventas ya limpias y calculadas. | El panel, los indicadores (Semanas 7–8) y el asistente (Mes 3). |

### El ciclo de vida de una importación

```
pendiente ─▶ en_curso ─▶ completado ──(botón "Procesar")──▶ procesado=true
                  │                                              │
                  └──▶ error (archivo ilegible)     error (ETL) ◀┘
```

`completado` = «el archivo se leyó y se detectaron columnas». `procesado=true` =
«el ETL cargó las ventas al modelo analítico». Son dos pasos separados a
propósito: el usuario ve primero qué se detectó y luego decide cargar.

### Qué herramientas se usan

| Tarea | Herramienta |
|---|---|
| Recibir el archivo (multipart) | `multer` (Node), en memoria, límite 10 MB |
| Hash | `node:crypto` → SHA-256 |
| Guardar en disco | `node:fs/promises` |
| Vista previa (Node) | parser CSV propio + `xlsx` (SheetJS) para Excel |
| Lectura para el ETL (Python) | `pandas.read_csv` / `read_excel` (+ `openpyxl`) |
| Consultas SQL del ETL | `SQLAlchemy` Core (consultas de texto) + `psycopg` 3 |
| Limpieza de números y fechas | código propio + `pandas.to_datetime` |

---

## 15. Auditoría, historial y procesos

| Tabla | Alcance | Se escribe en… |
|---|---|---|
| `auditoria` | Toda la plataforma. Quién, qué acción, sobre qué entidad, desde qué IP. Se conserva aunque se borre el usuario (queda anónima). | registro, inicio_sesion, crear/editar/eliminar negocio, editar_perfil, cambiar_clave, activar/desactivar_2fa, subir_archivo, procesar_importacion, eliminar_cuenta. |
| `historial_negocio` | Un negocio concreto. Línea de tiempo legible para el dueño. | negocio_creado, negocio_editado, archivo_subido. |
| `procesos` | Trabajos de fondo (hoy solo `etl`). Guarda el `resultado` en JSON. | Cada ejecución del ETL, con éxito o con error. |

**Regla:** escribir en estos registros **nunca** rompe la operación principal.
`registrarAuditoria` y `registrarHistorial` capturan sus propios errores y solo
avisan en el log.

---

## 16. Seguridad y ley chilena

- **Contraseñas** con Argon2id; nunca en claro ni en los logs.
- **Sesiones**: token de acceso corto (JWT HS256, algoritmo fijado) + token de
  refresco opaco en cookie `httpOnly SameSite=Strict`, con hash en la base y
  rotación en cada uso.
- **2FA** (TOTP) opcional por cuenta.
- **Aislamiento**: un único middleware (`negocioPropio`) comprueba
  `id_propietario`; mismo `404` para «no existe» y «es de otro».
- **Límite de intentos** por cuenta (bloqueo temporal) y por IP (en registro,
  inicio y cambio de clave).
- **Cabeceras**: Helmet, CORS con lista blanca, cuerpo JSON máx. 1 MB, CSP en la
  web.
- **Inyección SQL**: Prisma parametriza todo; el ETL usa consultas
  parametrizadas de SQLAlchemy (nunca concatena valores).
- **IP no falseable**: `req.ip` solo hace caso a `X-Forwarded-For` si
  `CONFIAR_EN_PROXY=true`.
- **Ley 19.628 / 21.719 (Chile)**: consentimiento con fecha en el registro,
  política de privacidad en `/privacidad`, derecho de acceso
  (`GET /acceso/exportar`) y de supresión (`DELETE /acceso/cuenta`).
  Minimización: casi todo campo de negocio y los datos de contacto son
  opcionales. Detalle en `documentacion/proteccion-de-datos.md`.

**Pendiente:** verificación de correo, códigos de respaldo de 2FA, límite por IP
en Redis, RLS de PostgreSQL como segunda barrera, cifrado en reposo y copias
(Meses 4–5).

---

## 17. Cómo se ejecuta

Requiere **PostgreSQL 17** (local o en Docker) y la base `iviasense` creada. La
configuración vive en `.env` (raíz del repo).

```bash
# --- una sola vez ---
cp .env.ejemplo .env            # y ajustar DATABASE_URL
npm run preparar                # instala deps + migra + datos de ejemplo

# --- servidor + web ---
npm run local                   # http://localhost:5173  y  :4000

# --- servicio de análisis (para el ETL) ---
cd aplicaciones/analisis
.venv/Scripts/activate          # 1ª vez: python -m venv .venv && pip install -r requisitos.txt
uvicorn codigo.api.principal:app --reload --port 8000
```

| Comando | Hace |
|---|---|
| `npm run preparar` | instala + migra + datos de ejemplo |
| `npm run local` | arranca servidor y web a la vez |
| `npm run migrar` | aplica las migraciones pendientes |
| `npm run datos-iniciales` | recarga el calendario y el usuario demo |
| `npm run revisar-tipos` | TypeScript sin errores (servidor + web) |
| `npm run pruebas` | pruebas de servidor y web (Vitest) |
| `pytest` (en `aplicaciones/analisis`) | pruebas del ETL |
| `docker compose up --build` | los 5 contenedores, para otro equipo |

**Nota:** en el equipo de desarrollo actual Docker Desktop no siempre arranca.
El camino verificado es PostgreSQL local + `npm run local` + uvicorn. La puerta
de calidad son `revisar-tipos` + `pruebas` + `pytest` (hoy: 22 + 2 + 7 en verde).

---

## 18. Qué falta

- **Cierre de Mes 1:** integración continua real (el `ci.yml` ya existe; falta
  el remoto de GitHub).
- **Semana 7 — motor de indicadores:** vistas SQL en `analitica` y endpoints
  (ingresos, gastos, ganancia/pérdida, márgenes, productos top, tendencias),
  todos filtrados por negocio. Serán también las «herramientas» del asistente.
- **Semana 8 — panel:** React + Recharts con tarjetas de indicadores, gráficos,
  filtros y alertas.
- **Mes 3 — IA:** en `aplicaciones/analisis/codigo/agentes/`, un LLM que solo
  puede llamar a un catálogo cerrado de herramientas (las de la Semana 7),
  siempre con el `id_negocio` inyectado por el servidor. Tres modos, que ya
  tienen su pestaña en el módulo Asistente: **Hallazgos** (se calculan tras el
  ETL y se guardan), **Predicciones** (forecast + simulador «¿qué pasaría
  si…?»), **Conversación** (chat, se guarda en `conversaciones`/`mensajes`).
  Falta elegir el proveedor del LLM (`PROVEEDOR_IA` / `CLAVE_IA`).
