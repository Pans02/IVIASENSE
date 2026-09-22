# API del servidor

Prefijo: `/api`. Todas las respuestas son JSON. Los errores siguen la forma
`{ "error": { "codigo": "...", "mensaje": "...", "detalles"?: ... } }`.

## Autenticación

- **Token de acceso**: JWT corto (15 min). Se envía en cada petición protegida
  como `Authorization: Bearer <token>`. La web lo guarda solo en memoria.
- **Token de refresco**: cadena opaca larga (30 días). Viaja en una cookie
  `httpOnly`, `Secure` (en producción), `SameSite=Strict`, con ruta
  `/api/acceso`. En la base de datos solo se guarda su hash (`sesiones`).
  Cada refresco **rota** el token: revoca el anterior y entrega uno nuevo.
- Al caducar el token de acceso, la web llama a `POST /api/acceso/refresco` y
  reintenta la petición una vez, de forma transparente.

## Estado

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/estado` | Salud del servidor y de la base de datos. |
| GET | `/api/estado/resumen` | Conteos de ejemplo (solo en desarrollo). |

## Acceso

| Método | Ruta | Cuerpo | Notas |
|---|---|---|---|
| POST | `/api/acceso/registro` | `{ nombre, correo, clave }` | Crea la cuenta y abre sesión. Límite 10/min por IP. |
| POST | `/api/acceso/inicio` | `{ correo, clave }` | Inicia sesión. Límite 10/min por IP. Bloqueo temporal de la cuenta tras 5 fallos. |
| POST | `/api/acceso/refresco` | — (usa la cookie) | Renueva el token de acceso y rota el de refresco. |
| POST | `/api/acceso/cierre` | — | Revoca la sesión actual. |
| GET | `/api/acceso/yo` | — | Devuelve `{ usuario, negocios }`. Requiere token de acceso. |
| PATCH | `/api/acceso/perfil` | `{ nombre?, correo?, telefono?, direccion? }` | Edita el perfil. Requiere token de acceso. |
| POST | `/api/acceso/clave` | `{ claveActual, claveNueva }` | Cambia la contraseña y revoca las demás sesiones. Límite por IP. |
| POST | `/api/acceso/2fa/iniciar` | — | Genera un secreto TOTP pendiente; devuelve `{ secreto, uri, qr }`. |
| POST | `/api/acceso/2fa/activar` | `{ codigo }` | Confirma el código y activa la verificación en dos pasos. |
| POST | `/api/acceso/2fa/desactivar` | `{ codigo }` | Desactiva la verificación en dos pasos (exige un código válido). |
| GET | `/api/acceso/exportar` | — | Descarga todos los datos de la persona en JSON. |
| DELETE | `/api/acceso/cuenta` | — | Elimina la cuenta y todos sus datos. |

En `registro` el cuerpo incluye `consentimiento: true` (obligatorio). En
`inicio`, si la cuenta tiene la verificación en dos pasos activa y falta el
código, la respuesta es `401` con código `requiere_2fa`; se reintenta añadiendo
`codigo2fa`.

Respuesta de registro / inicio / refresco:

```json
{ "usuario": { "id": "...", "nombre": "...", "correo": "...", "rolGeneral": "normal" },
  "tokenAcceso": "<jwt>", "duracionAcceso": 900 }
```

## Negocios

Cada negocio pertenece a **una sola persona** (su dueño). No hay usuarios
invitados ni roles dentro del negocio. Todas las rutas requieren token de
acceso; las que actúan sobre un negocio concreto comprueban antes que ese
negocio es de quien hace la petición.

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/negocios` | Lista los negocios de la persona. |
| POST | `/api/negocios` | Crea un negocio. `{ nombre, sector?, area?, tamano?, region?, comuna?, anioInicio?, moneda?, descripcion? }` (solo `nombre` es obligatorio). |
| GET | `/api/negocios/:idNegocio` | Datos del negocio. |
| PATCH | `/api/negocios/:idNegocio` | Edita nombre, sector, descripción o configuración. |
| DELETE | `/api/negocios/:idNegocio` | Elimina el negocio y sus datos. |

Si el negocio no existe **o es de otra persona**, la respuesta es la misma:
`404 no_encontrado` (nunca se revela la existencia de negocios ajenos).

## Importaciones (carga de archivos)

Requieren sesión y ser dueño del negocio (`negocioPropio`).

| Método | Ruta | Descripción |
|---|---|---|
| POST | `/api/negocios/:idNegocio/importaciones` | Sube un archivo (`multipart/form-data`, campo `archivo`). `.csv`, `.xlsx`, `.xls`, hasta 10 MB. Devuelve el detalle con columnas y vista previa. |
| GET | `/api/negocios/:idNegocio/importaciones` | Historial de importaciones del negocio. |
| GET | `/api/negocios/:idNegocio/importaciones/:id` | Detalle: archivo, columnas detectadas, muestra de filas, estado. |
| POST | `/api/negocios/:idNegocio/importaciones/:id/procesar` | Lanza el ETL: el servidor llama al servicio de análisis, que limpia el archivo y carga las ventas al modelo analítico. Idempotente. |
| DELETE | `/api/negocios/:idNegocio/importaciones/:id` | Elimina el archivo, la importación y, si ya se había procesado, las ventas que aportó a `analitica.fact_ventas`. Cuerpo obligatorio: `{ "confirmar": true }` (si falta o es `false`, `422`). Permanente. |

Al subir: se valida el formato y el tamaño, se guarda el archivo en disco (con
hash SHA-256), se registra en `archivos` e `importaciones`, se detectan las
columnas y se vuelca una muestra a `datos_en_bruto`.

Al procesar (Semana 6): el servidor Node hace `POST` a
`ANALISIS_URL/etl/ejecutar` (con la cabecera `X-Token-Servicios`), y el servicio
de análisis (Python + Pandas) mapea las columnas del usuario a los conceptos
del modelo (fecha, producto, cantidad, precio, costo, descuento), limpia fila a
fila, y carga `analitica.dim_producto`, `analitica.dim_negocio` y
`analitica.fact_ventas` (cada fila con el `id_importacion` que la cargó, para
poder aislar o borrar su aporte más tarde). Actualiza `importaciones`
(`procesado`, `registros_validos`, `registros_error`) y registra el proceso en
`procesos`.

Al borrar: si la importación ya se procesó, primero se eliminan sus filas de
`fact_ventas` (`idNegocio` + `idImportacion`) y luego el archivo (cascada de
Prisma sobre `importaciones` y `datos_en_bruto`). El archivo físico solo se
borra del disco si ninguna otra importación del negocio sigue usando la misma
ruta (la subida deduplica por hash: subir el mismo contenido dos veces
comparte un solo archivo en disco).

## Indicadores (Semana 7)

Requieren sesión y ser dueño del negocio (`negocioPropio`). Solo se ejecutan
los indicadores del catálogo (`indicadores.catalogo.ts`), una lista blanca:
no hay forma de pedir una consulta arbitraria. Ese mismo catálogo será la
base de las herramientas del agente de IA en el Mes 3.

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/negocios/:idNegocio/indicadores` | Lista el catálogo: `[{ nombre, descripcion }]`. |
| GET | `/api/negocios/:idNegocio/indicadores/:nombre` | Ejecuta un indicador. `404` si el nombre no está en la lista blanca. |

Parámetros de consulta comunes: `desde`, `hasta` (`AAAA-MM-DD`, opcionales) e
`idImportacion` (opcional). Sin `idImportacion` el indicador es **global**
(todo el negocio); con él, muestra solo lo que aportó esa importación en
concreto — así se puede ver "cómo cambian los datos del negocio con este
archivo nuevo" frente al total acumulado.

| Indicador | Parámetros propios | Devuelve |
|---|---|---|
| `resumen` | — | `{ ingresos, costos, margen, margenPorcentaje, cantidad, numeroVentas, ticketPromedio }` del período. |
| `tendencia` | — | Serie mensual: `[{ ano, mes, ingresos, costos, margen, cantidad, numeroVentas }]`. |
| `productos` | `direccion` (`mas`\|`menos`, def. `mas`), `criterio` (`cantidad`\|`ingresos`\|`margen`, def. `cantidad`), `limite` (1–50, def. 10) | Ranking: `[{ idProducto, nombre, cantidad, ingresos, margen }]`. |
| `concentracion` | — | Regla 80/20: `{ totalProductos, numeroProductos, porcentajeIngresos, productos }` — el número mínimo de productos (los de mayor ingreso) que ya suman el 80% de lo vendido. Señal que no se lee directo en la tabla: hay que ordenar y acumular. |
| `estancados` | `diasSinVenta` (1–365, def. 30), `limite` (1–50, def. 10) | `[{ idProducto, nombre, ultimaVenta, diasSinVenta, cantidadHistorica }]` — productos que vendían y llevan N días sin ninguna venta. La referencia de "hoy" es la fecha más reciente que tiene el propio negocio (no la fecha real), para no dar falsos positivos con datos históricos. |

`concentracion` y `estancados` son estadística pura sobre los datos ya cargados
(sin IA): responden a "qué no es obvio mirando la tabla", no a "qué deberías
hacer" — eso último es el Agente analista del Mes 3.

Se apoyan en las vistas SQL `analitica.vista_ventas_diaria` y
`analitica.vista_ventas_producto` (`base-de-datos/vistas/`, aplicadas con
`npm run vistas`), agregadas por negocio y día (o negocio, producto y día).

## Cadena de comprobaciones por petición

1. `autenticado`: valida el token de acceso y carga `req.usuario`.
2. `negocioPropio`: busca el negocio `:idNegocio`; si no existe o su
   `id_propietario` no es `req.usuario.id`, responde `404` (mismo error en
   ambos casos). Guarda `req.negocio`.
3. Toda consulta de datos del negocio filtra por `idNegocio`.
4. Las acciones sensibles se registran en `auditoria` y en `historial_negocio`.

## Pendiente (endurecimiento posterior, ver decisión 0004)

- Detección de reúso del token de refresco con revocación de toda la familia.
- Límite por IP con ventana deslizante en Redis (ahora es en memoria).
- Reglas a nivel de fila (RLS) de PostgreSQL como segunda barrera de aislamiento.
- Tiempo de respuesta constante en el inicio de sesión.
