# Ficha del proyecto — IVIASENSE

Documento resumen. Se actualiza al cierre de cada mes.
Fuente original: "Tesis Datos.docx". Este archivo recoge además las decisiones
aclaradas durante la planificación.

---

## 1. Identificación

| Campo | Definición |
|---|---|
| Nombre | IviaSense |
| Tipo | Plataforma web SaaS de análisis de datos |
| Propósito | Transformar los datos que ya tiene un negocio en información útil para tomar decisiones |
| Público objetivo | Micro, pequeñas y medianas empresas (PYMEs) |
| Enfoque inicial | Negocios comerciales y financieros con poca o ninguna capacidad de análisis de datos |
| Modalidad | Servicio web (se usa desde el navegador) |
| Objetivo del MVP | Tener la plataforma funcionando de extremo a extremo, al principio básica |
| Datos que maneja | Ventas, ingresos, costos, gastos, ganancias, productos, inventario y otros datos del negocio |

---

## 2. Problema que resuelve

Las PYMEs suelen tener bastante información, pero dispersa en Excel, CSV o bases
de datos, y sin herramientas para analizarla. IviaSense permite usar esos datos
existentes sin necesidad de conocimientos técnicos: los centraliza y a partir de
ahí genera indicadores, análisis, predicciones y recomendaciones.

---

## 3. Cómo funciona (flujo principal)

```
Datos del negocio (Excel / CSV / BD)
        │
        ▼
Ingesta  →  Limpieza y validación (ETL)  →  Base de datos (PostgreSQL)
        │
        ▼
Análisis (indicadores, tendencias, anomalías)
        │
        ▼
Inteligencia artificial (analista, chatbot, predictivo)
        │
        ▼
Simulación de escenarios  →  Recomendaciones
        │
        ▼
Panel con indicadores y gráficos  →  El dueño decide
```

---

## 4. Modelo de usuarios y negocios

- **Un solo tipo de usuario: el dueño.** Entra con sus credenciales y ve **sus
  negocios**. No hay usuarios invitados, cuentas de equipo ni roles compartidos:
  IVIASENSE es una herramienta de **análisis y apoyo a la decisión**, no un
  sistema para administrar o gestionar el negocio.
- Un mismo dueño puede tener **varios negocios** (tiendas, mini‑empresas), cada
  uno con **sus propios datos y su propio historial**. En la base de datos, cada
  negocio guarda su `id_propietario`.
- Puede **agregar un registro nuevo** (subir un archivo) o **consultar datos
  anteriores** mediante el panel o el chat.
- Los datos de un negocio **solo los ve su dueño** (aislamiento): se comprueba en
  cada petición contra `negocios.id_propietario`.
- `rol_general` (`normal` / `soporte`) queda para soporte de la plataforma en el
  futuro; hoy todos los usuarios son `normal`.

---

## 5. Arquitectura y tecnologías

| Parte | Tecnología | Responsabilidad |
|---|---|---|
| Interfaz web | React + Vite + TypeScript | Lo que ve y usa el dueño: paneles, gráficos, chat |
| Servidor / API | Node.js + Express + TypeScript | Usuarios, negocios, archivos, seguridad, comunicación entre servicios |
| Servicio de análisis | Python + FastAPI | Limpieza de datos (ETL), cálculo de indicadores, modelos de predicción y agentes de IA — **todo en un solo servicio** |
| Base de datos | PostgreSQL | Una sola instancia con dos esquemas: `gestion` (operativo) y `analitica` (modelo estrella para el panel) |
| Diseño visual | Tailwind CSS + componentes propios + animaciones | Aspecto moderno y profesional, en lenguaje sencillo. **No se usa Metabase** |
| Gráficos | Recharts | Gráficos del panel |
| Contenedores | Docker + Docker Compose | Base de datos ya; el resto se añade por partes |
| Control de versiones | Git + GitHub | |
| Despliegue final | Servidor local (Xiaomi 11T Pro + Debian) y luego Google Cloud | Meses 4 y 5 |

---

## 6. Modelo de datos (dos modelos que se sincronizan)

- **Modelo operativo** (esquema `gestion`): la fuente de verdad. Usuarios,
  negocios, accesos, fuentes, archivos, importaciones, datos en bruto, procesos,
  historial de cada negocio, auditoría, sesiones e intentos de inicio de sesión,
  y las conversaciones del chat.
- **Modelo analítico** (esquema `analitica`): modelo estrella para consultas
  rápidas del panel. Dimensiones (tiempo, negocio, producto, cliente, fuente) y
  hechos (ventas y, opcionales, costos, inventario, devoluciones).

**Sincronización:** `negocios` (operativo) es el maestro; `dim_negocio`
(analítico) es una copia con la misma clave. Se sincroniza al crear o editar un
negocio y cada vez que se procesan datos cargados. El detalle está en
[modelo-de-datos/sincronizacion.md](modelo-de-datos/sincronizacion.md).

**Ajustes respecto al diagrama original:** se añaden las tablas `sesiones`,
`intentos_login`, `conversaciones` y `mensajes`, y se añade `id_negocio` a las
dimensiones de producto, cliente y fuente (para el aislamiento).

---

## 7. Inteligencia artificial: 3 agentes + orquestador

Se construyen en el Mes 3 y se integran en el Mes 4. Todos usan un modelo de
lenguaje (LLM) y **solo pueden usar herramientas autorizadas**: nunca ejecutan
SQL libre y siempre reciben el `id_negocio` inyectado por el servidor.

| Agente | Para qué sirve |
|---|---|
| Agente analista | Analiza los datos, interpreta los indicadores, explica los resultados y propone oportunidades, riesgos y acciones |
| Chatbot de consultas | El dueño pregunta en lenguaje natural ("¿qué producto vendí menos este trimestre?") y recibe una respuesta sencilla |
| Agente predictivo | Predice ventas y demanda, y simula escenarios "qué pasaría si…" (precios, costos, etc.) |
| Orquestador | Recibe el mensaje del usuario y decide qué agente responde; mantiene el hilo de la conversación |

---

## 8. Seguridad

| Área | Medida |
|---|---|
| Contraseñas | Guardadas con hash Argon2id (nunca en texto claro) |
| Sesiones | Token de acceso corto + token de refresco rotatorio en cookie httpOnly; tabla de sesiones con opción de revocar |
| Límite de intentos de inicio de sesión | Máximo de intentos por IP y por cuenta; tras varios fallos, bloqueo temporal con espera creciente; mensaje de error genérico; cada fallo queda en auditoría |
| Permisos | Un solo tipo de usuario (el dueño); cada persona solo accede a los negocios que ha creado |
| Aislamiento | Cada petición comprueba `negocios.id_propietario` y cada consulta filtra por `id_negocio`; en el Mes 4 se refuerza con reglas a nivel de fila en PostgreSQL |
| Entradas | Validación de todos los datos que llegan a la API |
| Otras | HTTPS/TLS, CORS con lista blanca, límite de peticiones, protección contra inyección SQL y XSS, auditoría |
| IA | Acceso limitado, herramientas autorizadas, sin SQL libre |

Calendario de seguridad: Mes 1 autenticación básica y límite de intentos ·
Mes 2 validación de archivos · Mes 3 autorización de los agentes · Mes 4
seguridad completa · Mes 5 pruebas de seguridad y copias de respaldo.

---

## 9. Metodología y modelos de trabajo

- **Metodología:** desarrollo **incremental basado en RUP**. Cada mes es una
  iteración que entrega algo que funciona y permite validar y ajustar los
  requisitos con el usuario.
- **Modelo de datos:** operativo (relacional) + analítico (modelo estrella /
  OLAP), descritos arriba.
- **Modelo de arquitectura:** tres servicios (web, servidor, análisis) que se
  comunican por API REST, más una base de datos compartida con dos esquemas.
- **Modelo de despliegue:** contenedores Docker; primero local, luego servidor
  local físico, luego nube.

---

## 10. Cronograma (5 meses)

| Mes | Tema | Objetivo |
|---|---|---|
| Mes 1 | Base de la plataforma | Plataforma funcionando de extremo a extremo, aunque básica: Git, estructura, base de datos, registro/inicio de sesión, negocios del dueño y primera interfaz |
| Mes 2 | Datos + panel | Que un negocio pueda cargar sus datos (Excel/CSV), pasarlos por limpieza (ETL), calcular indicadores y verlos en un panel con gráficos y filtros |
| Mes 3 | IA + predicciones | Preparar datos para machine learning, modelo de predicción, agente analista y chatbot |
| Mes 4 | Escenarios + seguridad + Docker | Simulador "qué pasaría si", recomendaciones de IA, seguridad completa y contenedores para todos los servicios |
| Mes 5 | Producción + nube + tesis | Docker completo, servidor local, Google Cloud con HTTPS, pruebas, documentación y presentación final |

Las fechas son orientativas, no estrictas.

---

## 11. Estado actual

**Mes 1 completado.** Hecho: repositorio y estructura, base de datos (esquemas
`gestion` y `analitica`) con migración y datos de ejemplo, los tres servicios
arrancando, y cuentas + sesiones + negocios del dueño + primera interfaz
privada (registro, inicio de sesión, lista de negocios, panel vacío). El
recorrido completo se probó contra PostgreSQL local (nativo, v17): registro,
inicio de sesión, alta/edición/baja de negocios, aislamiento entre usuarios,
refresco de sesión y bloqueo por intentos fallidos. Ronda de pruebas en verde
(16) e integración continua mínima añadida (`.github/workflows/ci.yml`).
Siguiente: Mes 2 — carga de archivos, ETL y panel. Detalle en
[plan-mes-1-y-2.md](plan-mes-1-y-2.md) y en el README.
