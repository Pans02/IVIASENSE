# 0004 — Seguridad y autenticación

## Decisión

### Contraseñas
- Hash con **Argon2id**. Nunca se guarda ni se registra la contraseña en claro.

### Verificación en dos pasos (2FA) — implementada
- **TOTP** (códigos de 6 dígitos, compatibles con Google Authenticator, Authy,
  1Password…). El secreto se guarda en `usuarios.mfa_secreto`; solo cuenta como
  activo si `usuarios.mfa_activo`.
- Activación: `POST /api/acceso/2fa/iniciar` genera el secreto y el QR;
  `POST /api/acceso/2fa/activar` lo confirma con un código.
- En el inicio de sesión, si está activo y falta el código, se responde `401`
  con código `requiere_2fa`; la web pide el código y reintenta.
- Pendiente: códigos de respaldo de un solo uso.

### Protección de datos (Chile)
- Consentimiento explícito y con fecha en el registro; política de privacidad en
  `/privacidad`; derecho de acceso (`GET /api/acceso/exportar`) y de supresión
  (`DELETE /api/acceso/cuenta`). Detalle en
  [proteccion-de-datos.md](../proteccion-de-datos.md).

### Sesiones
- **Token de acceso** corto (~15 min), enviado en la cabecera `Authorization`.
  Contiene solo el identificador del usuario y su rol general.
- **Token de refresco** largo (~7–30 días), opaco (no es un JWT), guardado en una
  **cookie httpOnly, Secure, SameSite=Strict**. En la base de datos solo se
  guarda su hash, en la tabla `sesiones`.
- **Rotación con detección de reúso:** cada uso del token de refresco emite uno
  nuevo e invalida el anterior. Si llega uno ya usado, se revoca toda la familia
  de sesiones.
- El **negocio activo no va en el token**: se pasa en cada petición (por la ruta)
  y se comprueba que su `id_propietario` es el usuario autenticado. Ese es el
  punto único donde se aplica el aislamiento.

### Límite de intentos de inicio de sesión
- **Por IP:** ventana deslizante (ej. 10 intentos por minuto); al superarla,
  respuesta 429 temporal.
- **Por cuenta:** contador de fallos consecutivos. A los 5 fallos, bloqueo
  temporal con espera creciente (1 min → 5 min → 15 min → 30 min…). Se reinicia
  con un inicio de sesión correcto.
- **Mensaje de error genérico** ("credenciales inválidas") y tiempo de respuesta
  constante, para no revelar si un correo existe.
- Cada intento fallido queda registrado en `auditoria` con IP y fecha.
- En el Mes 1 el contador vive en la base de datos; en el Mes 4 se puede mover a
  Redis y añadir CAPTCHA tras el umbral.

### Permisos

- **Un solo tipo de usuario: el dueño.** No hay usuarios invitados ni roles
  dentro de un negocio. IVIASENSE es una herramienta de análisis y apoyo a la
  decisión, no un sistema para administrar el negocio ni para que trabaje un
  equipo.
- Cada persona solo puede ver y usar **los negocios que ha creado**
  (`negocios.id_propietario`). No existe la tabla `usuario_negocio`.
- `rol_general` en `usuarios` (`normal` / `soporte`) queda reservado para
  soporte de la plataforma; hoy todos son `normal`.

### Aislamiento entre negocios
- Toda consulta a datos de un negocio filtra por `id_negocio`, y el acceso a
  ese negocio se comprueba antes contra `negocios.id_propietario`.
- En el Mes 4 se añade una segunda barrera con reglas a nivel de fila (RLS) de
  PostgreSQL.

### Cadena de comprobaciones por petición
1. Verificar el token de acceso y cargar el usuario (`autenticado`).
2. Buscar el negocio `:idNegocio`; si no existe o no es del usuario, `404`
   (mismo error en ambos casos) — middleware `negocioPropio`.
3. Inyectar `id_negocio` en todas las consultas.
4. Registrar en auditoría e historial las acciones sensibles.

### Endurecimiento transversal
- Cabeceras seguras (Helmet), CORS con lista blanca, límite de peticiones,
  validación de entrada en todos los endpoints, protección contra inyección SQL
  (consultas parametrizadas) y XSS (React escapa por defecto + CSP).
- **Secretos de sesión y del canal entre servicios** (`CLAVE_TOKEN_ACCESO`,
  `CLAVE_TOKEN_REFRESCO`, `TOKEN_ENTRE_SERVICIOS`): mínimo 32 caracteres
  aleatorios. `entorno.ts` los valida al arrancar: en producción **no arranca**
  si falta alguno o sigue con el valor de ejemplo; fuera de producción avisa.
- **Logs sin datos sensibles**: el registrador (`registro.ts`) borra
  `Authorization`, `Cookie`, `Set-Cookie` y los campos de contraseña/código
  antes de escribir cada línea (`redact`), para que ningún token quede guardado.
- **Cuenta de demostración** (`demo@iviasense.local`): el script de datos
  iniciales solo la crea cuando `ENTORNO` ≠ `produccion`.
- **Repositorio GitHub**: privado, sin colaboradores externos, alertas de
  dependencias (Dependabot) y arreglos automáticos activados. El fichero `.env`
  nunca se versiona (`.gitignore`); en el repo solo está `.env.ejemplo` con
  plantillas.

## Calendario

| Mes | Alcance de seguridad |
|---|---|
| 1 | Autenticación básica + límite de intentos de inicio de sesión |
| 2 | Validación de archivos subidos |
| 3 | Autorización de los agentes de IA y de la API interna |
| 4 | Seguridad completa (HTTPS/TLS, RLS, revisión total) |
| 5 | Pruebas de seguridad y copias de respaldo |
