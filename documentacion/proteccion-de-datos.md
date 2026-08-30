# Protección de datos (Chile)

Cómo IVIASENSE se alinea con la **Ley N.º 19.628** (sobre protección de la vida
privada) y la **Ley N.º 21.719** (nueva ley de protección de datos personales,
que crea la Agencia de Protección de Datos y se acerca al RGPD europeo).

> Este documento describe las medidas técnicas implementadas. **No sustituye una
> revisión legal**: antes de un uso real en producción, un abogado debe validar
> la política de privacidad, los plazos de conservación y el rol de
> «responsable» / encargado de datos.

## Principios aplicados

| Principio | Cómo se cumple en la plataforma |
|---|---|
| **Licitud y consentimiento** | En el registro hay una casilla obligatoria para aceptar la política de privacidad. Se guarda `usuarios.fecha_consentimiento`. Sin aceptar, el registro devuelve `422`. |
| **Finalidad** | Los datos se usan solo para prestar el servicio (análisis del negocio) y para la seguridad de la cuenta. Documentado en `/privacidad`. |
| **Minimización** | Solo se pide nombre y correo para la cuenta. El modelo analítico (`analitica`) guarda únicamente medidas y dimensiones útiles, no una copia del Excel. |
| **Calidad / rectificación** | *Mi cuenta → Perfil* permite corregir nombre y correo (`PATCH /api/acceso/perfil`). |
| **Seguridad** | Ver la sección siguiente y la decisión [0004](decisiones/0004-seguridad-y-autenticacion.md). |
| **Derecho de acceso y portabilidad** | *Mi cuenta → Descargar mis datos* entrega un JSON con todo lo guardado (`GET /api/acceso/exportar`). |
| **Derecho de supresión** | *Mi cuenta → Eliminar mi cuenta* borra la cuenta, sus negocios y sus datos (`DELETE /api/acceso/cuenta`). Los registros de auditoría se conservan anonimizados (sin `id_usuario`). |
| **Responsabilidad proactiva** | Toda acción sensible queda en la tabla `auditoria` (quién, qué, cuándo, IP). |

## Medidas de seguridad

- Contraseñas con **Argon2id**; nunca en texto claro ni en los registros.
- **Verificación en dos pasos** (TOTP) opcional para cada cuenta.
- Sesiones: token de acceso corto + token de refresco opaco en cookie
  `httpOnly` `SameSite=Strict`; rotación en cada refresco; revocación de las
  demás sesiones al cambiar la contraseña.
- **Aislamiento**: cada negocio pertenece a un único dueño; se comprueba en cada
  petición (`negocioPropio`).
- Límite de intentos por cuenta y por IP en registro, inicio de sesión y cambio
  de contraseña.
- Cabeceras de seguridad (Helmet), CORS con lista blanca, política de contenido
  (CSP) en la web, validación de todas las entradas (Zod), consultas
  parametrizadas (Prisma).
- Cifrado en tránsito (HTTPS/TLS) en el despliegue (Mes 4).

## Pendiente (endurecimiento posterior)

- Verificación del correo electrónico (requiere envío de email).
- Cifrado en reposo de la base de datos y copias de respaldo cifradas (Mes 5).
- Registro de actividades de tratamiento y designación formal de encargado.
- Procedimiento documentado de notificación de brechas a la Agencia y a los
  afectados.
- Revisión legal de la política de privacidad y de los plazos de conservación.
