# Guía de conceptos y arquitectura de IVIASENSE

Este documento no es una especificación técnica (para eso está
`referencia-tecnica-backend.md`); es una **guía para entender el "por qué" y
el "cómo"** detrás de las decisiones ya tomadas: qué es una API, por qué esto
es un SaaS, cómo se comunican los 3 programas, qué metodología seguimos, cómo
es el modelo de datos, y qué hace cada herramienta que aparece en el código.

---

## 1. Panorama general: 3 programas + 1 base de datos

IVIASENSE no es "un programa": son **tres programas independientes que se
hablan entre sí por red**, más una base de datos que comparten (dividida en
dos partes lógicas). Esto se llama una **arquitectura de servicios** (no
"microservicios" en el sentido estricto — son solo 3 piezas con
responsabilidades separadas, no decenas de servicios diminutos).

```
 Navegador (persona usando la app)
        │  HTTPS
        ▼
 ┌────────────────┐        HTTP interno (JSON)        ┌──────────────────┐
 │  web            │ ───────────────────────────────► │  servidor         │
 │  React (Vite)   │ ◄─────────────────────────────── │  Node.js/Express  │
 │  puerto 5173    │                                   │  puerto 4000       │
 └────────────────┘                                   └─────────┬─────────┘
                                                                  │ HTTP interno
                                                                  │ + token entre
                                                                  │   servicios
                                                                  ▼
                                                        ┌──────────────────┐
                                                        │  analisis         │
                                                        │  Python/FastAPI   │
                                                        │  puerto 8000       │
                                                        └─────────┬─────────┘
                                                                  │
                              ┌───────────────────────────────────┴──────────┐
                              ▼                                              ▼
                     PostgreSQL: esquema "gestion"                PostgreSQL: esquema "analitica"
                     (usuarios, negocios, archivos...)             (modelo estrella para el panel)
```

**Reglas fijas de esta arquitectura** (decisión
[0002-arquitectura-general.md](decisiones/0002-arquitectura-general.md)):

- **`web` nunca habla con la base de datos ni con `analisis` directamente.**
  Solo conoce a `servidor`. Esto es intencional: todo el control de acceso
  (¿quién eres?, ¿es tuyo este negocio?) vive en un solo lugar.
- **`servidor` es el único que expone una API al navegador.** Es el "portero":
  valida quién eres, qué puedes ver, y le pasa trabajo pesado a `analisis`
  cuando corresponde (limpiar un archivo, calcular indicadores).
- **`analisis` nunca es visible desde internet.** Solo el servidor puede
  llamarlo, y tiene que mandar un "token entre servicios" (una clave
  compartida) en cada petición — así, aunque alguien encontrara el puerto 8000
  abierto, no podría usarlo sin esa clave.
- **Una sola base de datos, dos esquemas.** No son dos bases distintas: es una
  instancia de PostgreSQL con dos "carpetas" de tablas (`gestion` y
  `analitica`), explicado en la sección 6.

### ¿Por qué separar así, y no un solo programa grande?

- **El lenguaje correcto para cada tarea:** Node/TypeScript es cómodo para
  una API web con autenticación y lógica de negocio; Python tiene el
  ecosistema de datos (Pandas, futuros modelos de machine learning) que Node
  no tiene con la misma madurez.
- **Aislar el riesgo:** si `analisis` tuviera una falla de seguridad, no está
  expuesto directamente a internet — hay que pasar primero por `servidor`.
- **Escalar por separado:** el día que subir/procesar archivos sea lo lento,
  se puede poner más capacidad solo a `analisis`, sin tocar `servidor` ni
  `web`.

---

## 2. ¿Qué es una API, y cómo la usa este proyecto?

**API** (interfaz de programación de aplicaciones) es, en corto, un
**contrato de comunicación entre dos programas**: define qué le puedes pedir
a un programa, cómo se lo pides, y qué te va a contestar — sin que tengas que
saber cómo funciona por dentro.

Este proyecto usa **API REST sobre HTTP**, el estilo más común en la web:

- Cada "cosa" (un negocio, un archivo, un indicador) tiene una **URL** propia,
  por ejemplo `/api/negocios/:id/importaciones`.
- El **verbo HTTP** dice la intención:
  - `GET` → leer/consultar (no cambia nada).
  - `POST` → crear algo nuevo (o, en este proyecto, también "ejecutar una
    acción", como `POST /importaciones/:id/procesar`).
  - `DELETE` → borrar.
  - (No usamos `PUT`/`PATCH` en este proyecto todavía; las actualizaciones que
    hay se resuelven con rutas y verbos específicos.)
- El **cuerpo de la petición y la respuesta** viaja como **JSON**
  (`{"correo": "...", "clave": "..."}`), el formato de intercambio de datos
  más usado entre web y servidores.
- El **código de estado HTTP** de la respuesta dice qué pasó sin tener que
  leer el cuerpo: `200` (éxito), `401` (no autenticado), `404` (no existe, o
  no es tuyo — ver sección 6), `422` (los datos que mandaste no son válidos),
  `500` (error inesperado del servidor).

### Ejemplo real: subir y procesar un archivo (una API real, con 3 llamadas)

```
1. Navegador → servidor:   POST /api/negocios/:id/importaciones   (sube el archivo)
                            servidor guarda el archivo en disco y responde con
                            un id de "importación" + una vista previa.

2. Navegador → servidor:   POST /api/negocios/:id/importaciones/:idImp/procesar
                            servidor NO limpia el archivo el mismo: le pide a
                            analisis que lo haga.

3. servidor → analisis:    POST /etl/ejecutar   (con el token entre servicios)
                            analisis lee el archivo, lo limpia, lo carga a
                            analitica.fact_ventas, y responde "listo, X ventas
                            cargadas". El servidor devuelve eso al navegador.
```

Esto es exactamente lo que se verificó de punta a punta al validar las
Semanas 6–8 (ver `plan-mes-1-y-2.md`): cada flecha de ese diagrama es una
llamada HTTP real, con su propio JSON de entrada y salida.

---

## 3. ¿Cómo funciona "el servidor" por dentro?

`servidor` está construido con **Node.js** (el motor que ejecuta JavaScript
fuera del navegador) y **Express** (la librería que arma rutas HTTP encima de
Node). Una petición pasa por **capas**, en este orden fijo (ver
`aplicaciones/servidor/codigo/aplicacion/servidor.ts`):

```
Petición HTTP
   │
   ▼
1. helmet()          → agrega cabeceras de seguridad a la respuesta
2. cors()             → decide si el origen (dominio) que llama tiene permiso
3. express.json()     → convierte el cuerpo de la petición (texto) en un objeto JS
4. cookieParser()     → lee las cookies (el token de refresco de sesión vive ahí)
5. pinoHttp()         → registra la petición (para poder depurar después)
   │
   ▼
6. Rutas (/api/...)
     │
     ▼
   middleware "autenticado"     → ¿quién eres? (verifica el token JWT)
     │
     ▼
   middleware "negocioPropio"   → ¿este negocio es tuyo? (si no, 404)
     │
     ▼
   Ruta específica → llama a un "servicio" (la lógica: ej. importaciones.servicio.ts)
     │
     ▼
   El servicio usa Prisma para leer/escribir en PostgreSQL
     │
     ▼
   Responde JSON
   │
   ▼ (si algo lanzó un error en cualquier paso)
7. manejadorErrores   → siempre al final: convierte cualquier error en una
                        respuesta JSON prolija, nunca en un stack trace crudo
```

Este patrón (rutas → middlewares → servicio → base de datos) es lo que se
suele llamar **arquitectura en capas**: cada capa tiene una sola
responsabilidad, y una capa solo le habla a la de al lado (las rutas no tocan
Prisma directamente, por ejemplo). Esto hace que cada pieza se pueda probar
por separado (por eso hay pruebas de rutas con `supertest` que ni siquiera
necesitan una base de datos real para la mayoría de los casos).

---

## 4. ¿Por qué IVIASENSE es un SaaS?

**SaaS** (*Software as a Service*, software como servicio) es un modelo donde
el programa **no se instala en la computadora de la persona**: corre en un
servidor (tuyo, o de un proveedor cloud), y la persona lo usa desde el
navegador, entrando con su cuenta, sin instalar nada ni preocuparse de
actualizaciones, backups o el motor de base de datos.

IVIASENSE cumple las características que definen un SaaS:

| Característica del SaaS | Cómo se ve en IVIASENSE |
|---|---|
| **Acceso por navegador, sin instalación** | `web` es una SPA (aplicación de una sola página) en React; el dueño de la PYME solo necesita un navegador. |
| **Multiusuario con datos aislados** (*multi-tenant*) | Cada persona (`Usuario`) es dueña de sus propios negocios; el middleware `negocioPropio` es el único punto donde se hace cumplir ese aislamiento — nadie puede ver datos de un negocio que no es suyo, ni con la URL exacta en la mano. |
| **El proveedor mantiene la infraestructura** | Las migraciones de base de datos, las copias de seguridad, la limpieza de datos (ETL) y el cálculo de indicadores los hace el sistema, no la persona. |
| **Actualizaciones centralizadas** | Cuando se agrega una función nueva (como el panel de indicadores de la Semana 7-8), todos los usuarios la reciben al instante, sin "instalar una versión nueva". |
| **Modelo de valor recurrente** | El valor no es "vender una copia del programa" sino el uso continuo: mientras más datos reales cargue el negocio, más útil es el panel — es el modelo típico de suscripción de un SaaS (aunque la parte de cobro/planes todavía no está construida). |

Nota importante (ya está en la memoria del proyecto): hoy el sistema es
**single-tenant por usuario, no multi-tenant con roles compartidos** — cada
negocio tiene un único dueño, no hay "invitar a un socio" ni roles dentro de
un mismo negocio. Es un SaaS igual (la infraestructura es compartida entre
todos los usuarios), pero el modelo de colaboración dentro de un negocio es
deliberadamente simple por ahora.

---

## 5. Metodología: incremental basada en RUP

Documentado formalmente en
[decisiones/0001-metodologia.md](decisiones/0001-metodologia.md). La idea
central:

**RUP** (*Rational Unified Process*) es un marco de trabajo clásico de
ingeniería de software que divide un proyecto en 4 fases:

1. **Inicio** — se define el alcance y el riesgo principal del proyecto.
2. **Elaboración** — se define la arquitectura (las decisiones grandes y
   difíciles de revertir).
3. **Construcción** — se construye la mayor parte de las funciones.
4. **Transición** — se pule, se prueba con usuarios reales, se entrega.

RUP "puro" es pesado en documentación formal. Lo que se decidió acá es usar
esas 4 fases **como marco de tiempo**, pero llenarlas con **entregas
incrementales mensuales** (el otro ingrediente: desarrollo **incremental**,
donde cada entrega agrega una porción de funcionalidad completa y usable,
en vez de entregar todo junto al final):

```
Mes 1        Mes 2              Mes 3         Mes 4          Mes 5
Inicio    │  Elaboración/       │ Construcción │Construcción │ Transición
          │  Construcción       │              │             │
──────────┼─────────────────────┼──────────────┼─────────────┼───────────
Semanas   │ Semanas 5-8:         │ Agentes IA:  │ Predicción  │ Pulido,
1-4:      │ carga de archivos,   │ orquestador, │ y           │ pruebas
login,    │ ETL, motor de        │ analista,    │ escenarios  │ finales,
negocios, │ indicadores, panel   │ chatbot      │             │ entrega
seguridad │ (dashboard)          │              │             │
básica    │                      │              │             │
   ↓            ↓                      ↓              ↓             ↓
"funciona  "funciona y se       "funciona y   "funciona y   "listo para
y se       puede mostrar":      se puede      se puede      el usuario
puede      login real + subir   mostrar":     mostrar":     final"
mostrar"   datos + ver el       preguntas en  predicciones
           panel con cifras     lenguaje      de ventas
           reales               natural
```

Cada mes (cada "iteración") termina con **algo que corre de verdad y se
puede probar**, no con un documento o un prototipo desechable. Eso es lo que
se ha estado verificando en cada cierre de mes: no solo "el código compila",
sino "se puede hacer el recorrido completo como usuario real" (por eso las
capturas de Playwright, y ahora la validación en Docker). Los **requisitos se
ajustan al final de cada iteración** según lo aprendido — por ejemplo, el
soporte para columnas en inglés en el ETL (Semana 7) salió de probar con
archivos reales, no estaba planeado desde el inicio.

Las decisiones grandes de arquitectura (los 3 servicios, los 2 esquemas de
base de datos, JWT vs. sesiones, etc.) se tomaron temprano — eso es la fase
de "Elaboración" de RUP — y quedan registradas como **ADRs** (*Architecture
Decision Records*, documentos cortos con decisión + motivo + alternativas
descartadas) en `documentacion/decisiones/`. Esa carpeta es en sí misma parte
de la metodología: cada decisión importante queda con su razón por escrito,
para no tener que recordarla de memoria ni repetir la discusión.

---

## 6. Modelo relacional de la base de datos

Una sola instancia de PostgreSQL, **dos esquemas** (decisión
[0003](decisiones/0003-base-de-datos-y-migraciones.md)):

- **`gestion`** — datos operativos, la fuente de verdad. La administra
  Prisma (migraciones con tipado en TypeScript).
- **`analitica`** — modelo estrella (dimensiones + hechos), pensado para
  consultas rápidas de agregación para el panel. Es **derivado**: se
  reconstruye a partir de `gestion` vía el ETL, nunca se edita a mano.

Los dos esquemas están deliberadamente desacoplados: `analitica.fact_ventas`
guarda `id_importacion` como un dato suelto, **sin llave foránea real** hacia
`gestion.importaciones` — así cada esquema puede evolucionar (o migrarse a
otra base, en el futuro) sin arrastrar al otro.

### 6.1 Esquema `gestion` (operativo)

```mermaid
erDiagram
    Usuario ||--o{ Sesion : "tiene"
    Usuario ||--o{ Negocio : "es dueño de"
    Usuario ||--o{ Auditoria : "genera"
    Usuario ||--o{ Conversacion : "participa en"

    Negocio ||--o{ Fuente : "configura"
    Negocio ||--o{ Archivo : "sube"
    Negocio ||--o{ Proceso : "ejecuta"
    Negocio ||--o{ HistorialNegocio : "registra"
    Negocio ||--o{ Conversacion : "tiene"

    Fuente ||--o{ Archivo : "origina"
    Archivo ||--o{ Importacion : "genera"
    Importacion ||--o{ DatoEnBruto : "contiene"

    Conversacion ||--o{ Mensaje : "contiene"

    Usuario {
        string id PK
        string correo UK
        string claveHash
        enum rolGeneral
        boolean mfaActivo
        string mfaSecreto
        datetime fechaConsentimiento
    }
    Negocio {
        string id PK
        string idPropietario FK
        string nombre
        string sector
        string moneda
        json configuracion
    }
    Archivo {
        string id PK
        string idNegocio FK
        string idFuente FK
        string formato
        int tamano
        string ubicacion
        string hash
    }
    Importacion {
        string id PK
        string idArchivo FK
        enum estado
        int registrosTotales
        int registrosValidos
        int registrosError
        boolean procesado
    }
    Conversacion {
        string id PK
        string idNegocio FK
        string idUsuario FK
        string titulo
    }
    Mensaje {
        string id PK
        string idConversacion FK
        enum autor
        string contenido
        json herramientasUsadas
    }
```

**Qué hace cada tabla** (nombres reales en `schema.prisma`):

| Tabla | Para qué sirve |
|---|---|
| `usuarios` | Cuentas. Guarda el hash de la contraseña (nunca la contraseña), el secreto de 2FA si está activo, y el consentimiento de datos (ley chilena). |
| `sesiones` | Tokens de refresco activos, para poder cerrar sesión de forma remota (revocar). |
| `intentos_login` | Registro de cada intento de inicio de sesión (para limitar fuerza bruta). |
| `negocios` | Cada negocio/tienda. Un usuario puede tener varios. |
| `fuentes` | De dónde vienen los datos de un negocio (hoy: archivos; a futuro: conexión a otra base de datos). |
| `archivos` | Cada archivo subido: dónde quedó guardado, su hash (para detectar duplicados), su tamaño. |
| `importaciones` | Cada intento de cargar un archivo: cuántas filas se leyeron, cuántas sirvieron, si ya se procesó. |
| `datos_en_bruto` | Las filas del archivo tal cual llegaron, antes de limpiar (para poder mostrar "esto es lo que leímos" y depurar errores). |
| `procesos` | Seguimiento de trabajos de fondo (el ETL, y a futuro las predicciones): estado, resultado. |
| `historial_negocio` | Línea de tiempo de eventos de un negocio (para la sección "Ver mis archivos subidos", auditoría interna del negocio). |
| `auditoria` | Quién hizo qué y desde qué IP — trazabilidad de seguridad. |
| `conversaciones` / `mensajes` | El chat con la IA (Mes 3 en adelante); las tablas ya existen, vacías hasta ahora. |

### 6.2 Esquema `analitica` (modelo estrella)

Un **modelo estrella** es el patrón clásico para analítica: una tabla de
**hechos** (los eventos que se miden — acá, cada venta) en el centro, rodeada
de tablas de **dimensiones** (los "por qué lados se puede mirar" ese hecho:
por producto, por negocio, por fecha).

```mermaid
erDiagram
    DimTiempo ||--o{ FactVenta : "ocurre en"
    DimNegocio ||--o{ FactVenta : "pertenece a"
    DimProducto ||--o{ FactVenta : "es de"
    DimSucursal ||--o{ FactVenta : "opcional"
    DimMedioPago ||--o{ FactVenta : "opcional"

    DimTiempo {
        int idTiempo PK "AAAAMMDD"
        date fecha
        int mes
        int trimestre
        boolean esFinDeSemana
    }
    DimNegocio {
        string idNegocio PK
        string nombre
        string sector
    }
    DimProducto {
        string idProducto PK
        string idNegocio
        string nombre
        string categoria
    }
    DimSucursal {
        string idSucursal PK
        string idNegocio
        string nombre
        string region
    }
    DimMedioPago {
        string idMedioPago PK
        string idNegocio
        string nombre
    }
    FactVenta {
        string idVenta PK
        int idTiempo FK
        string idNegocio FK
        string idProducto FK
        string idSucursal FK "nullable, opcional"
        string idMedioPago FK "nullable, opcional"
        string idImportacion "sin FK real, ver 6.3"
        decimal cantidad
        decimal precioUnitario
        decimal ingreso
        decimal costo
        decimal margen
    }
```

`DimSucursal` y `DimMedioPago` (agregadas 2026-09-22) son **opcionales y
bajo demanda**: solo se crean si algún archivo subido trae esa columna
(`sucursal`/`tienda`/`store` o `medio de pago`/`payment`, ver `mapeo.py`).
Una venta sin esos datos se carga igual, con esos dos campos en `NULL` — no
es un requisito para poder procesar un archivo.

Encima de `fact_ventas` viven las **vistas SQL** (`base-de-datos/vistas/`,
aplicadas por `aplicar-vistas.ts`, ver sección 8): `vista_ventas_diaria`,
`vista_ventas_producto`, `vista_ventas_sucursal` y `vista_ventas_medio_pago`
pre-agregan sumas por negocio/día/producto/sucursal/medio de pago, para que
los endpoints de indicadores (Semana 7 y siguientes) no tengan que sumar
millones de filas en cada consulta del panel.

### 6.3 El punto de conexión entre los dos esquemas

`fact_ventas.id_importacion` es el único hilo que conecta lo analítico con lo
operativo, y a propósito **no es una llave foránea real** de base de datos
(no hay un `REFERENCES gestion.importaciones(id)`): así, `analitica` puede
recalcularse, migrarse o incluso vivir en otra base de datos el día de mañana
sin arrastrar una dependencia dura hacia `gestion`. Es lo que permite, por
ejemplo, el filtro "ver todo el negocio" vs. "ver solo este archivo" del
panel (Semana 7-8): simplemente se filtra por ese campo, o no.

---

## 7. El viaje completo de un archivo: de la subida al dashboard (y a la IA)

Las secciones anteriores explicaron las piezas por separado. Acá se arma la
película completa: qué le pasa a un Excel/CSV desde que el dueño del negocio
lo sube hasta que ve cifras en su panel — y hacia dónde apunta esa misma
información cuando entren los agentes de IA (Mes 3-4).

**1. Subir el archivo** — *Web → servidor, `POST /negocios/:id/importaciones`*
El dueño del negocio sube su Excel o CSV desde el panel. `multer` recibe el
archivo; el servidor lo guarda en la carpeta compartida
`almacenamiento/<idNegocio>/` (identificado por su hash, para detectar
duplicados) y responde de inmediato con una vista previa de las columnas que
detectó — todavía sin limpiar ni cargar nada. Dónde queda el dato:
`gestion.archivos` y `gestion.importaciones` (estado "completado" = se leyó
bien, pero `procesado` sigue en `false`).

**2. Leer y mapear las columnas** — *servidor → análisis, `POST /etl/ejecutar`*
Al presionar "Procesar y cargar", el servidor le pide al servicio de análisis
(Python) que lea ese mismo archivo desde la carpeta compartida. Pandas lo
carga como tabla, y `mapeo.py` identifica qué columna es fecha, producto,
cantidad, precio, costo, descuento o total — por sinónimos en español e
inglés, sin asumir un orden ni nombres de columna fijos. Esto es justo lo que
permite que cada archivo tenga una estructura distinta sin que el sistema
"adivine mal" cuál columna es cuál.

**3. Limpiar y calcular** — *Python + Pandas, limpieza (ETL)*
Se normalizan números en distintos formatos (`1.234,56`, `$1.500`) y fechas
en varios formatos (día/mes/año, ISO). Se descartan las filas sin
fecha/producto/cantidad, o con fecha fuera del calendario cargado
(2023–2027) — y esas filas se cuentan y se explican en `observaciones`, nunca
se ocultan en silencio. Con lo que queda, se calcula ingreso, costo y margen
de cada línea de venta.

**4. Cargar al modelo analítico** — *SQLAlchemy → esquema `analitica`*
Cada línea limpia se guarda como una fila de `analitica.fact_ventas`,
enlazada a `dim_producto`, `dim_negocio` y `dim_tiempo`, y marcada con
`idImportacion` (para poder ver "solo este archivo" más adelante). De vuelta
en `gestion`, la importación queda `procesado: true`, con cuántas filas
sirvieron y cuántas no. El dato operativo original en `gestion` no se toca ni
se borra.

**5. Calcular indicadores y armar el dashboard** — *vistas SQL → servidor →
React + Recharts*
Las vistas `vista_ventas_diaria` y `vista_ventas_producto` pre-agregan las
sumas para que las consultas del panel sean rápidas. El servidor expone los
endpoints de indicadores (resumen, tendencia, productos, concentración,
estancados, día de semana); la web los consume por `fetch` y arma el panel:
KPIs, 3 gráficos y alertas en lenguaje simple — el navegador nunca toca la
base de datos directamente (sección 1).

**6. (Futura, Mes 3-4) Análisis en lenguaje natural y predicción de
escenarios** — *agentes de IA sobre el mismo catálogo de indicadores*
El orquestador y el agente analista van a usar esos mismos endpoints de
indicadores como "herramientas" autorizadas — nunca SQL libre — para
responder preguntas en lenguaje natural y explicar hallazgos (Mes 3, chatbot
de consultas). El agente predictivo (Mes 4) va a entrenar y usar modelos
sobre `fact_ventas` para proyectar ventas futuras y simular escenarios "qué
pasaría si" (ej. subir un precio, sumar una promoción). Regla de seguridad ya
decidida: el `id_negocio` siempre lo inyecta el servidor; el modelo de
lenguaje nunca ve credenciales ni la base de datos directamente (decisión
[0005-agentes-de-ia.md](decisiones/0005-agentes-de-ia.md)).

---

## 8. Herramientas y librerías: qué es cada una y por qué está

### 8.1 Motor y framework del servidor

| Herramienta | Qué es | Para qué se usa acá |
|---|---|---|
| **Node.js** | Entorno que ejecuta JavaScript/TypeScript fuera del navegador (en un servidor). | Es el motor sobre el que corre todo `servidor`. |
| **Express** | Framework minimalista para armar rutas HTTP y middlewares en Node. | Define las rutas de la API (`/api/...`) y la cadena de middlewares (sección 3). |
| **TypeScript** | JavaScript con tipos estáticos, revisados antes de ejecutar (`tsc --noEmit`). | Atrapa errores de tipos en tiempo de desarrollo (por ejemplo, mandar un `string` donde se espera un `number`), no en producción. |
| **tsx** | Ejecuta TypeScript directo, sin un paso de compilación manual; incluye "watch" (recarga sola al guardar). | Se usa en desarrollo (`npm run desarrollo`) para no tener que compilar cada cambio. |

### 8.2 Seguridad, autenticación y autorización

Es fácil pensar que "seguridad" es solo Helmet/CORS, pero en este proyecto se
reparte en capas distintas, cada una resolviendo un problema distinto:

| Herramienta | Problema que resuelve | Cómo se usa acá |
|---|---|---|
| **Helmet** | Cabeceras HTTP que reducen ataques comunes del navegador (XSS, *clickjacking*, *sniffing* de tipo de contenido). | `app.use(helmet())` al principio de todo — agrega automáticamente cabeceras como `X-Frame-Options`, `Content-Security-Policy`, etc. |
| **CORS** (paquete `cors`) | Por defecto, un navegador bloquea que una web en un dominio llame a una API en otro dominio (*same-origin policy*). CORS es el mecanismo que permite abrir esa puerta **solo a los orígenes que uno autoriza**. | `cors({ origin: config.origenesPermitidos, credentials: true })` — solo `http://localhost:5173` (o el dominio real en producción) puede llamar a la API, no cualquier página. |
| **jose + JWT** | **JWT** (*JSON Web Token*) es un estándar para "credenciales que se verifican sin consultar una base de datos": un texto firmado digitalmente que dice "soy el usuario X, y esto lo firmó el servidor". **jose** es la librería que firma (`SignJWT`) y verifica (`jwtVerify`) esos tokens. | El **token de acceso** (corto, minutos) es un JWT: viaja en la cabecera `Authorization: Bearer ...`, y el servidor lo verifica sin tocar la base de datos — por eso es rápido. Fija el algoritmo (`HS256`) explícitamente al verificar, para evitar el ataque clásico de "confusión de algoritmo". |
| **Tokens de refresco propios (no JWT)** | El JWT no se puede "revocar" a mitad de camino (es válido hasta que expira, sí o sí). Para poder cerrar sesión de verdad, se necesita algo consultable. | El **token de refresco** es una cadena aleatoria opaca (`crypto.randomBytes`), larga (semanas), que viaja en una cookie `httpOnly`. En la base solo se guarda su **hash SHA-256** (tabla `sesiones`) — así, aunque alguien viera la base de datos, no podría reconstruir el token real ni suplantar una sesión. |
| **@node-rs/argon2** | **Argon2id** es el algoritmo de *hashing* de contraseñas recomendado actualmente (ganó la *Password Hashing Competition*). Nunca se guarda la contraseña en texto plano: se guarda un hash que no se puede revertir. | `contrasenas.ts`: `cifrarContrasena` al registrarse, `contrasenaCoincide` al iniciar sesión (recalcula y compara, nunca "desencripta"). |
| **otplib + qrcode** | **TOTP** (*Time-based One-Time Password*) es el algoritmo detrás de la verificación en dos pasos (2FA) de apps como Google Authenticator. `otplib` genera y verifica esos códigos; `qrcode` genera la imagen QR que la persona escanea para vincular su app de autenticación. | Activación opcional de 2FA en la cuenta (`mfaActivo`, `mfaSecreto` en `usuarios`). |
| **cookie-parser** | Lee y parsea las cookies que llegan en cada petición. | Necesario para leer la cookie del token de refresco. |
| **zod** | Librería de **validación de esquemas**: define la forma esperada de un dato (tipos, largos mínimos, formatos) y lo valida en tiempo de ejecución, no solo en tiempo de compilación. | Valida el cuerpo de cada petición (por ejemplo, "el correo tiene formato de correo", "la contraseña tiene mínimo 8 caracteres") antes de que la lógica de negocio la toque — devuelve `422` si algo no calza. También valida las variables de entorno al arrancar (`entorno.ts`), para fallar temprano y con un mensaje claro si falta una configuración obligatoria. |
| **Middleware `negocioPropio`** (código propio, no una librería) | Este es el punto de **autorización** (no solo autenticación): verifica que el negocio que se pide en la URL le pertenece a quien hace la petición. | Es el único lugar donde se aplica el aislamiento entre negocios (sección 4) — devuelve `404` tanto si el negocio no existe como si es de otra persona, para no revelar información. |

### 8.3 Datos y persistencia

| Herramienta | Qué es | Para qué se usa acá |
|---|---|---|
| **Prisma** | *ORM* (*Object-Relational Mapper*): traduce entre modelos de TypeScript y tablas SQL, y gestiona las migraciones de la base de datos de forma versionada. | Define el esquema completo (`schema.prisma`), genera un cliente tipado (`@prisma/client`) que usan todos los servicios de `servidor`, y aplica migraciones (`prisma migrate deploy`). |
| **PostgreSQL** | Motor de base de datos relacional. | Una sola instancia, dos esquemas (sección 6). |
| **multer** | Middleware de Express para recibir archivos subidos por formulario (`multipart/form-data`), algo que `express.json()` no sabe leer. | Recibe el Excel/CSV que sube la persona en `POST /importaciones`. |
| **xlsx (SheetJS)** | Librería para leer/escribir archivos Excel (`.xlsx`, `.xls`) desde JavaScript. | Lee la primera vista previa del archivo subido (antes de mandarlo a limpiar). Actualizada al build oficial de SheetJS por una vulnerabilidad de seguridad (ver conversación anterior). |
| **dotenv / dotenv-cli** | Carga variables de entorno desde un archivo `.env` a `process.env`. | Configuración local (claves, URLs, puertos) sin *hardcodear* nada en el código. |

### 8.4 Observabilidad

| Herramienta | Qué es | Para qué se usa acá |
|---|---|---|
| **pino / pino-http** | Librería de *logging* estructurado (cada línea de log es JSON, no texto suelto) — mucho más rápida que `console.log` y más fácil de analizar con herramientas externas. | `pinoHttp` registra cada petición HTTP (método, ruta, duración, error si lo hubo); útil para depurar justo lo que se vio en la validación de Docker (los *stack traces* que aparecieron en los logs del contenedor). |

### 8.5 Frontend (`web`)

| Herramienta | Qué es | Para qué se usa acá |
|---|---|---|
| **React** | Librería para construir interfaces declarativas basadas en **componentes** (piezas reutilizables de UI que reciben datos y devuelven qué mostrar). | Toda la interfaz: páginas, tarjetas, formularios. |
| **Vite** | Herramienta de compilación y servidor de desarrollo para proyectos frontend modernos — mucho más rápida que las herramientas anteriores (Webpack) gracias a que no empaqueta todo de entrada, solo lo que se pide. | `npm run desarrollo` levanta el servidor de desarrollo en el puerto 5173, con recarga instantánea al guardar. |
| **react-router-dom** | Enrutador para SPAs: define qué componente se muestra según la URL del navegador, sin recargar la página. | Todas las rutas de la web (`/panel`, `/importar`, `/negocios/:id`, etc.), incluida `RutaProtegida` (redirige a login si no hay sesión). |
| **Tailwind CSS (v4)** | Framework de CSS por **clases utilitarias** (`flex`, `gap-3`, `text-sm`) en vez de escribir hojas de estilo separadas por componente. | Todo el estilo visual del proyecto ("Graphite"/"Claro"); los tokens de color y tipografía del tema están centralizados en `global.css` con `@theme`. |
| **framer-motion** | Librería de animaciones declarativas para React. | Transiciones suaves (aparecer/desaparecer, toasts de notificación, micro-interacciones). |
| **recharts** | Librería de gráficos para React, construida sobre SVG. | Los 3 gráficos del panel (Semana 8): área de tendencia, donut de concentración, barras por día de semana. |
| **lucide-react** | Set de iconos SVG como componentes de React. | Todos los iconos de la interfaz (candados, flechas, alertas...). |
| **i18n propio** (código del proyecto, no una librería externa) | Sistema de traducción ES/EN hecho a medida: un diccionario por idioma, tipado para que a una clave nueva en español le "falta" su traducción en inglés y `tsc` lo marque como error. | `aplicaciones/web/codigo/i18n/` — decisión deliberada de no traer una librería de i18n completa (como `i18next`) para un caso de uso simple de dos idiomas. |

### 8.6 Servicio de análisis (`analisis`, Python)

| Herramienta | Qué es | Para qué se usa acá |
|---|---|---|
| **FastAPI** | Framework web de Python moderno, con validación de datos automática (basada en tipos) y generación automática de documentación de API. | Expone `POST /etl/ejecutar` y `GET /estado`; valida automáticamente el cuerpo de las peticiones con Pydantic. |
| **Uvicorn** | Servidor ASGI (el "motor" que realmente atiende las conexiones HTTP para una app FastAPI). | Ejecuta la app FastAPI (`uvicorn codigo.api.principal:app`), con recarga automática en desarrollo. |
| **Pydantic / pydantic-settings** | Librería de validación y modelado de datos por tipos (el equivalente Python de lo que hace `zod` en el servidor Node). `pydantic-settings` la especializa para leer configuración desde variables de entorno. | Valida el cuerpo de las peticiones a la API, y define `Configuracion` (`configuracion.py`) — el archivo que se corrigió para que funcionara también dentro de Docker. |
| **Pandas** | Librería de análisis de datos en tablas (*dataframes*) — el estándar de facto en Python para limpiar y transformar datos tabulares. | Todo el ETL (`codigo/etl/`): detecta columnas por sinónimo, normaliza números y fechas en distintos formatos, descarta filas inválidas. |
| **SQLAlchemy** | *Toolkit* de acceso a bases de datos en Python (puede usarse como ORM completo, o —como acá— para armar consultas/inserciones SQL de forma más controlada). | Escribe los datos ya limpios a `analitica.dim_producto` / `dim_negocio` / `fact_ventas`. Por decisión de arquitectura (0003), el servicio Python **nunca crea ni altera tablas** — solo escribe filas; Prisma es el único dueño de la estructura. |
| **psycopg (v3)** | *Driver* de PostgreSQL para Python (la librería de bajo nivel que de verdad abre la conexión TCP y habla el protocolo de Postgres). | Motor de conexión que usa SQLAlchemy por debajo. |
| **openpyxl** | Librería para leer archivos `.xlsx` desde Python (el motor que usa Pandas por debajo cuando el archivo es Excel). | Lectura de archivos Excel en el ETL. |
| **pytest / httpx** | `pytest` es el *framework* de pruebas estándar de Python; `httpx` es un cliente HTTP que permite probar los endpoints de FastAPI sin levantar un servidor real. | Las 8 pruebas del servicio de análisis. |

### 8.7 Pruebas (los 3 servicios)

| Herramienta | Dónde | Para qué |
|---|---|---|
| **Vitest** | servidor y web | *Test runner* rápido (compatible con la sintaxis de Jest) integrado de forma nativa con Vite. |
| **Supertest** | servidor | Simula peticiones HTTP contra la app de Express **sin levantar un puerto real** — así las pruebas de rutas son rápidas y no dependen de que algo esté "corriendo". |
| **@testing-library/react** | web | Prueba componentes de React simulando cómo los usaría una persona (por texto visible, por rol accesible), no por detalles internos de implementación. |
| **jsdom** | web | Simula un DOM de navegador dentro de Node, para poder correr pruebas de componentes sin abrir un navegador real. |
| **Playwright** | validación manual (no en el pipeline de pruebas automáticas todavía) | Automatiza un navegador real (Chromium) para tomar capturas de pantalla y verificar flujos completos como los vería una persona — así se validó el panel de la Semana 8 "en el navegador real", no solo por API. |

---

## 9. Glosario de comandos de Git

**Git** es el sistema que guarda el historial de cambios del proyecto: cada
`commit` es una "foto" del código en un momento dado, con un mensaje
explicando qué cambió y por qué. No hace falta memorizar todo — con los
comandos de esta sección alcanza para el día a día del proyecto.

### 9.1 Cambios locales

| Comando | Qué hace | Cuándo usarlo |
|---|---|---|
| `git status` | Muestra qué archivos cambiaron, cuáles están listos para guardar y cuáles no. | El primer comando a correr siempre, antes de cualquier otro. |
| `git diff` | Muestra línea por línea qué cambió, todavía sin confirmar. | Para revisar exactamente qué se modificó antes de guardarlo. |
| `git add <archivo>` | Marca un archivo como "listo" para el próximo commit. | Después de revisar los cambios con `git diff`. |
| `git commit -m "..."` | Guarda una foto permanente de los cambios marcados, con un mensaje. | Al cerrar una unidad de trabajo completa (ej. "Semana 7: indicadores"). |
| `git log` | Muestra el historial de commits. | Para ver qué se hizo y cuándo. |

### 9.2 Ramas (branches)

| Comando | Qué hace | Cuándo usarlo |
|---|---|---|
| `git branch` | Lista las ramas existentes. | Para ver en qué rama estás parado ahora mismo. |
| `git switch -c <nombre>` | Crea una rama nueva y se cambia a ella. | Antes de empezar una función nueva, para no tocar `main` directamente. |
| `git switch <nombre>` | Cambia a una rama que ya existe. | Para volver a `main` o a otra rama en curso. |
| `git merge <nombre>` | Trae los cambios de otra rama a la rama actual. | Cuando una función terminada en su propia rama está lista para unirse. |

### 9.3 Repositorio remoto (GitHub)

| Comando | Qué hace | Cuándo usarlo |
|---|---|---|
| `git clone <url>` | Descarga una copia completa de un repositorio remoto. | La primera vez que se trabaja con un repositorio. |
| `git pull` | Trae y aplica los cambios del remoto a la rama local. | Antes de empezar a trabajar, para no quedar desactualizado. |
| `git push` | Sube los commits locales al repositorio remoto. | Después de hacer commit, para respaldarlo y que otros lo vean. |
| `git fetch` | Descarga los cambios del remoto sin aplicarlos todavía. | Para revisar qué cambió antes de mezclarlo. |

### 9.4 Deshacer cosas

| Comando | Qué hace | Cuándo usarlo |
|---|---|---|
| `git restore <archivo>` | Descarta cambios no confirmados en un archivo (vuelve al último commit). | Cuando algo se rompió y conviene empezar de nuevo, sin guardar el intento. |
| `git stash` | Guarda los cambios no confirmados "a un lado" temporalmente. | Para cambiar de rama rápido sin perder trabajo a medio hacer. |
| `git revert <commit>` | Crea un commit nuevo que deshace los cambios de uno anterior, sin borrar historial. | Para deshacer algo que ya se subió al remoto, sin reescribir historia compartida. |
| `git reset` | Mueve la rama a un commit anterior (con distintos niveles de fuerza). | Con cuidado — `--hard` puede perder trabajo sin confirmar. |

**Dos comandos para usar con cuidado:** `git reset --hard` y `git push --force`
pueden borrar trabajo de forma permanente (el primero descarta cambios
locales, el segundo sobrescribe el historial remoto). Nunca se usan "por
defecto" — solo cuando se entiende exactamente qué se va a perder.

Un flujo típico para agregar algo al proyecto (como las dimensiones nuevas de
esta sesión): `git status` para ver qué cambió → `git diff` para revisarlo →
`git add` los archivos correctos → `git commit -m "..."` con un mensaje que
explique el porqué → `git push` cuando esté listo para compartirlo.

---

## 10. Cómo se conecta todo esto con lo que ya está construido

- **`documentacion/referencia-tecnica-backend.md`** — el detalle técnico
  exhaustivo de cada endpoint, modelo y regla de negocio (consultarlo cuando
  se necesite un dato preciso, no una explicación de concepto).
- **`documentacion/plan-mes-1-y-2.md`** — el registro semana a semana de qué
  se construyó, con qué se probó, y qué se corrigió en el camino (evidencia
  del enfoque incremental de la sección 5).
- **`documentacion/decisiones/`** — el "por qué" de cada decisión de
  arquitectura grande, con alternativas descartadas.
- **`base-de-datos/vistas/`** — las vistas SQL del esquema `analitica`
  mencionadas en la sección 6.2, aplicadas por
  `aplicaciones/servidor/prisma/aplicar-vistas.ts`.

Si en algún punto un concepto de esta guía no calza con lo que ves en el
código (por ejemplo, si se agrega un cuarto servicio, o cambia el algoritmo
de tokens), es señal de que este documento quedó desactualizado y conviene
avisar para corregirlo — a diferencia del código, este archivo no se
verifica solo.
