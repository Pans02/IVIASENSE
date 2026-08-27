# 0005 — Agentes de inteligencia artificial

## Contexto

El documento de la tesis define una capa de IA con: orquestador, agente analista,
chatbot y agente predictivo. Regla clave del documento: la IA tiene "acceso
limitado y herramientas autorizadas, sin SQL libre".

## Decisión

**Tres agentes + un orquestador**, dentro del servicio de análisis (Python).
Se construyen en el **Mes 3** y se integran con recomendaciones en el **Mes 4**.

| Componente | Función |
|---|---|
| Orquestador | Recibe el mensaje del usuario, decide qué agente responde (o encadena varios) y mantiene el hilo de la conversación |
| Agente analista | Analiza los datos, interpreta los indicadores, explica los resultados y propone oportunidades, riesgos y acciones |
| Chatbot de consultas | Convierte preguntas en lenguaje natural en llamadas a herramientas y responde de forma sencilla, sin tecnicismos |
| Agente predictivo | Predice ventas y demanda (envuelve los modelos de machine learning) y simula escenarios "qué pasaría si" |

## Cómo funcionan de forma segura

- Cada agente usa un modelo de lenguaje (LLM) que **solo puede llamar a
  herramientas autorizadas**, nunca ejecutar SQL.
- Las herramientas son funciones con parámetros cerrados, por ejemplo:
  `indicadores(negocio, rango, metrica)`, `serie_temporal(...)`,
  `productos_top(...)`, `prediccion(...)`, `escenario(...)`.
- El **`id_negocio` lo inyecta el servidor**, nunca el modelo. El LLM no ve
  credenciales, conexiones ni SQL.
- Cada herramienta comprueba el rol del solicitante dentro del negocio.
- Las conversaciones se guardan por negocio en las tablas `conversaciones` y
  `mensajes`, con aislamiento.

## Qué se prepara ya (Mes 1–2), sin construir los agentes

- Las herramientas de lectura serán **los mismos endpoints de indicadores** que
  se construyen en el Mes 2. Por eso ese motor se diseña como un catálogo de
  operaciones con lista blanca.
- Tablas `conversaciones` y `mensajes` creadas en el esquema, vacías hasta el
  Mes 3.
- Contrato (OpenAPI) de las rutas `/ia/*` reservado, aunque devuelva respuesta
  de ejemplo.
- Variable de entorno para el proveedor de IA. **La elección del proveedor
  (OpenAI u otro LLM) se decide al empezar el Mes 3**; no bloquea nada antes.
