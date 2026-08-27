# Requisitos

Tomados del documento de la tesis. Sirven de backlog: se irán marcando por mes.

## Requisitos funcionales

| Código | Nombre | Descripción | Mes previsto |
|---|---|---|---|
| RF-01 | Gestión de usuarios | Registrar usuarios, iniciar y cerrar sesión, gestión de sesión/token, roles y permisos | 1 |
| RF-02 | Gestión de negocios | El administrador crea y configura un negocio, lo consulta, gestiona sus usuarios y aísla su información | 1 |
| RF-03 | Gestión de acceso | El administrador gestiona los usuarios autorizados de su negocio | 1 |
| RF-04 | Carga de datos | Cargar archivos del negocio, al inicio Excel y CSV: selección, validación inicial, identificación de columnas, registro y resultado de la importación | 2 |
| RF-05 | Validación de archivos | Comprobar que los archivos tienen estructura y datos compatibles | 2 |
| RF-06 | Procesamiento ETL | Limpieza, validación, normalización y transformación; detección de errores; preparación de datos | 2 |
| RF-07 | Almacenamiento | Guardar los datos procesados en PostgreSQL | 2 |
| RF-08 | Cálculo de indicadores | Calcular métricas del negocio (KPIs) | 2 |
| RF-09 | Panel | Ver indicadores, gráficos, tablas, filtros y alertas | 2 |
| RF-10 | Análisis | Generar análisis de tendencias, anomalías y relaciones | 2–3 |
| RF-11 | Predicción | Generar predicciones con modelos de machine learning | 3 |
| RF-12 | Agente analista | Analizar información del negocio e interpretar resultados | 3 |
| RF-13 | Chatbot | Consultas del negocio en lenguaje natural | 3 |
| RF-14 | Escenarios | Modificar variables y evaluar escenarios hipotéticos ("qué pasaría si") | 4 |
| RF-15 | Recomendaciones | Generar oportunidades, riesgos y acciones sugeridas | 4 |
| RF-16 | Históricos | Consultar información histórica | 1–2 (base) / 3 (consulta por chat) |
| RF-17 | Aislamiento | Los datos de un negocio no quedan disponibles para otro no autorizado | 1 (base) / 4 (refuerzo) |
| RF-18 | Seguridad | Autenticación, autorización, RBAC, validación de entradas, límite de peticiones, CORS, protección SQLi y XSS, aislamiento, auditoría | 1 (básica) → 4 (completa) |

## Requisitos no funcionales

El documento los enumera pero **no fija valores concretos todavía**. Pendiente de
definir con el usuario:

- Seguridad, rendimiento, disponibilidad, escalabilidad, mantenibilidad,
  usabilidad, integridad de datos, aislamiento entre negocios, trazabilidad,
  compatibilidad, recuperación ante fallos.

Se propondrán objetivos medibles (por ejemplo: tiempo de respuesta del panel,
tamaño máximo de archivo, disponibilidad esperada) al cierre del Mes 2, cuando
haya datos reales de uso.
