# Modelo operativo (esquema `gestion`)

Es la **fuente de verdad**. Guarda quién usa el sistema, qué negocios hay, qué
archivos se subieron, el estado del procesamiento y el registro de todo lo que
pasa. Está pensado para escribir con seguridad y mantener la consistencia.

## Tablas

### Identidad y acceso

| Tabla | Para qué | Campos principales |
|---|---|---|
| `usuarios` | Personas que entran al sistema (dueños) | id, nombre, correo, clave_hash, rol_general, estado, fecha_creacion, intentos_fallidos, bloqueado_hasta, mfa_activo, mfa_secreto, fecha_consentimiento, telefono, direccion |
| `sesiones` | Tokens de refresco activos (para poder revocarlos) | id, id_usuario, hash_token, dispositivo, ip, fecha_creacion, fecha_expira, revocada |
| `intentos_login` | Registro de intentos de inicio de sesión (límite y auditoría) | id, correo, ip, exito, fecha |
| `negocios` | Cada negocio / tienda / mini-empresa. Pertenece a un solo dueño | id, **id_propietario**, nombre, sector, area, tamano, region, comuna, anio_inicio, moneda, descripcion, fecha_creacion, estado, configuracion (JSON) |

> **Un solo tipo de usuario.** Cada negocio tiene un `id_propietario` y solo su
> dueño puede verlo. No hay usuarios invitados ni roles dentro del negocio, así
> que **no existe la tabla `usuario_negocio`** del diagrama original.

### Fuentes y archivos

| Tabla | Para qué | Campos principales |
|---|---|---|
| `fuentes` | Orígenes de datos configurados por un negocio | id, id_negocio, tipo_fuente, nombre, conexion, descripcion, estado |
| `archivos` | Cada archivo subido | id, id_negocio, id_fuente, nombre, formato, tamano, ubicacion, hash, fecha_carga, estado |
| `importaciones` | Cada intento de cargar un archivo a la base | id, id_archivo, fecha_inicio, fecha_fin, estado, registros_totales, registros_validos, registros_error, observaciones |
| `datos_en_bruto` | Filas del archivo tal cual llegaron, antes de limpiar | id, id_importacion, fila, columna, valor_original, tipo_detectado, estructura (JSON), error, fecha_creacion |

### Procesos, historial y auditoría

| Tabla | Para qué | Campos principales |
|---|---|---|
| `procesos` | Seguimiento de trabajos (ETL, predicciones) | id, id_negocio, tipo_proceso, descripcion, estado, fecha_ejecucion, resultado, observaciones |
| `historial_negocio` | Línea de tiempo de eventos de un negocio | id, id_negocio, evento, descripcion, fecha |
| `auditoria` | Quién hizo qué y desde dónde | id, id_usuario, accion, entidad_afectada, id_entidad, fecha, ip_origen, detalles |

### Chat (se usa desde el Mes 3, tablas creadas antes)

| Tabla | Para qué | Campos principales |
|---|---|---|
| `conversaciones` | Un hilo de chat de un usuario en un negocio | id, id_negocio, id_usuario, titulo, fecha_creacion |
| `mensajes` | Cada mensaje del hilo (persona o IA) | id, id_conversacion, autor (usuario / ia), contenido, herramientas_usadas (JSON), fecha |

## Aislamiento

Casi todas las tablas llevan `id_negocio` (directo o a través de una relación).
En cada petición se comprueba que el `negocios.id_propietario` es el usuario
autenticado, y toda consulta se filtra por ese `id_negocio`.

## Diferencias respecto al diagrama original de la tesis

- `staging_datos` se llama `datos_en_bruto`.
- Se añaden: `sesiones`, `intentos_login`, `conversaciones`, `mensajes`.
- `usuarios` gana los campos `intentos_fallidos` y `bloqueado_hasta` para el
  límite de intentos de inicio de sesión.
- **Se elimina `usuario_negocio`**: no hay usuarios compartidos. Cada negocio
  guarda su `id_propietario` (un dueño por negocio).
