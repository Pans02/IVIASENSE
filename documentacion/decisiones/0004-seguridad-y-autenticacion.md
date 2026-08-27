# 0004 — Seguridad y autenticación

## Decisión

### Contraseñas
- Hash con **Argon2id**. Nunca se guarda ni se registra la contraseña en claro.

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
  y se valida contra la tabla `usuario_negocio`. Ese es el punto único donde se
  aplica el aislamiento.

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

### Permisos (RBAC)
- Dos roles dentro de un negocio: **administrador** y **consulta**.
- Cada endpoint declara el rol mínimo que necesita.

### Aislamiento entre negocios
- Toda consulta a datos de un negocio filtra por `id_negocio`, forzado en la capa
  de acceso a datos.
- En el Mes 4 se añade una segunda barrera con reglas a nivel de fila (RLS) de
  PostgreSQL.

### Cadena de comprobaciones por petición
1. Verificar el token de acceso y cargar el usuario.
2. Buscar la relación usuario–negocio; si no existe, 403.
3. Comprobar que el rol permite la acción.
4. Inyectar `id_negocio` en todas las consultas.
5. Registrar en auditoría las acciones sensibles.

### Endurecimiento transversal
- Cabeceras seguras (Helmet), CORS con lista blanca, límite de peticiones,
  validación de entrada en todos los endpoints, protección contra inyección SQL
  (consultas parametrizadas) y XSS (React escapa por defecto + CSP).

## Calendario

| Mes | Alcance de seguridad |
|---|---|
| 1 | Autenticación básica + límite de intentos de inicio de sesión |
| 2 | Validación de archivos subidos |
| 3 | Autorización de los agentes de IA y de la API interna |
| 4 | Seguridad completa (HTTPS/TLS, RLS, revisión total) |
| 5 | Pruebas de seguridad y copias de respaldo |
