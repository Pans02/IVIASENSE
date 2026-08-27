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

Respuesta de registro / inicio / refresco:

```json
{ "usuario": { "id": "...", "nombre": "...", "correo": "...", "rolGeneral": "normal" },
  "tokenAcceso": "<jwt>", "duracionAcceso": 900 }
```

## Negocios

Todas requieren token de acceso. Las que actúan sobre un negocio concreto
comprueban antes que la persona tiene acceso a él (aislamiento); las de
escritura exigen además rol **administrador** en ese negocio.

| Método | Ruta | Rol | Descripción |
|---|---|---|---|
| GET | `/api/negocios` | miembro | Lista los negocios de la persona con su rol. |
| POST | `/api/negocios` | — | Crea un negocio; quien lo crea queda como administrador. |
| GET | `/api/negocios/:idNegocio` | miembro | Datos del negocio. |
| PATCH | `/api/negocios/:idNegocio` | administrador | Edita nombre, sector, descripción o configuración. |
| GET | `/api/negocios/:idNegocio/usuarios` | miembro | Lista de miembros y sus roles. |
| POST | `/api/negocios/:idNegocio/usuarios` | administrador | `{ correo, rol }`. La persona debe estar registrada. |
| PATCH | `/api/negocios/:idNegocio/usuarios/:idUsuario` | administrador | `{ rol }`. |
| DELETE | `/api/negocios/:idNegocio/usuarios/:idUsuario` | administrador | Quita el acceso. |

Un negocio nunca puede quedarse sin ningún administrador: cambiar el rol o
quitar al último administrador devuelve `409 conflicto`.

## Cadena de comprobaciones por petición

1. `autenticado`: valida el token de acceso y carga `req.usuario`.
2. `contextoNegocio`: busca `usuario_negocio` para `:idNegocio`; si no existe,
   `404` (mismo error que si el negocio no existe: no se filtra su existencia).
   Guarda `req.negocio` y `req.rolEnNegocio`.
3. `exigeRolNegocio("administrador")`: comprueba el rol.
4. Toda consulta de datos del negocio filtra por `idNegocio`.
5. Las acciones sensibles se registran en `auditoria` y en `historial_negocio`.

## Pendiente (endurecimiento posterior, ver decisión 0004)

- Detección de reúso del token de refresco con revocación de toda la familia.
- Límite por IP con ventana deslizante en Redis (ahora es en memoria).
- Reglas a nivel de fila (RLS) de PostgreSQL como segunda barrera de aislamiento.
- Tiempo de respuesta constante en el inicio de sesión.
