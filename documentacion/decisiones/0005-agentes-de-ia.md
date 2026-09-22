# 0005 — Agentes de inteligencia artificial

## Contexto

El documento de la tesis define una capa de IA con: orquestador, agente analista,
chatbot y agente predictivo. Regla clave del documento: la IA tiene "acceso
limitado y herramientas autorizadas, sin SQL libre".

## Decisión (revisada 2026-09-22, al empezar el Mes 3)

El diseño original (orquestador + 3 agentes, los 4 conversando) se simplificó a
**dos agentes reales + un orquestador sin IA**, después de razonar el costo en
tokens y cómo los usaría de verdad el dueño de una PYME:

| Componente | Es una IA? | Función |
|---|---|---|
| **Orquestador** | No, es código normal | Decide con una regla simple (sin llamar a ningún LLM) si un evento dispara el generador de hallazgos (ej. "se acaba de procesar un archivo") o si un mensaje va al chatbot. Gratis: no gasta tokens. |
| **Chatbot conversacional** | Sí | Único lugar donde el usuario escribe. Responde preguntas normales ("¿cuánto vendí?") **y** preguntas de predicción/escenario ("¿qué pasaría si subo el precio?") en la misma conversación — la predicción es una herramienta más de su caja de herramientas, no un agente aparte. |
| **Generador de hallazgos del panel** (antes "agente analista") | Sí | No conversa con nadie. Se ejecuta solo, disparado por el orquestador cuando hay datos nuevos (justo después de procesar un archivo), y escribe 2-4 frases en lenguaje simple para la sección de hallazgos del panel — la parte "profunda" que hoy es un texto de ejemplo fijo. |

### Por qué se sacó el "agente predictivo" como conversación aparte

El usuario naturalmente pregunta el "qué pasaría si" **dentro del mismo chat**
donde pregunta cualquier otra cosa — separar eso en una tercera ventana de
conversación agrega fricción sin necesidad real. La predicción sigue siendo
una pieza propia por dentro (un modelo estadístico en Python, no el LLM
"adivinando" números — ver más abajo), solo que el chatbot la usa como una
herramienta más.

### Por qué el orquestador no usa IA

Route "esto es un mensaje de chat" vs. "esto es un archivo recién procesado"
es una decisión que no necesita entender lenguaje natural — es una regla de
programa (`if`). Antes de esta revisión, la idea era que un LLM decidiera a
cuál de 3 agentes mandar cada mensaje, lo que hubiera costado una llamada a
la IA completa **solo para enrutar**, antes de la llamada real que resuelve
la pregunta. Quitar ese paso reduce el costo de tokens por pregunta a casi la
mitad (ver "Límite de uso" abajo).

## Cómo funcionan de forma segura

- Cada uno de los dos agentes usa un modelo de lenguaje (LLM) que **solo
  puede llamar a herramientas autorizadas**, nunca ejecutar SQL.
- Las herramientas son funciones con parámetros cerrados: el mismo catálogo
  de indicadores construido en el Mes 2 (`resumen`, `tendencia`,
  `productos`...), más las nuevas de predicción/escenario y de comparación
  entre negocios (ver abajo).
- El **`id_negocio` lo inyecta el servidor**, nunca el modelo. El LLM no ve
  credenciales, conexiones ni SQL.
- Cada herramienta comprueba el rol del solicitante dentro del negocio.
- Las conversaciones se guardan por negocio en las tablas `conversaciones` y
  `mensajes`, con aislamiento. Puede haber **varias conversaciones por
  negocio** (como distintos chats de Claude/ChatGPT, no un único hilo de por
  vida) — la persona elige cuándo crear una nueva; la memoria de los últimos
  mensajes es por conversación, no compartida entre todas (ajuste de la
  Semana 13, ver `plan-mes-3.md`).
- La predicción numérica real la calcula un modelo estadístico en Python
  (ej. sobre `analitica.fact_ventas`), no el LLM: el LLM traduce la pregunta
  a parámetros, ejecuta la herramienta de predicción, y explica el resultado
  en palabras — nunca inventa el número.

## Proveedor de IA: Groq (nivel gratuito)

Elegido por: es gratis, tiene buen soporte de "tool calling" (el modelo
elige qué herramienta llamar con parámetros), y no requiere hardware propio
(el modelo corre en los servidores de Groq, no en la máquina del proyecto).

El código se escribe detrás de una interfaz propia intercambiable
(`proveedor_ia`, en el servicio de análisis) para poder cambiar a otro
proveedor pagado, o a un modelo abierto corriendo en local con **Ollama**,
sin rediseñar nada — solo implementando la misma interfaz. Ollama queda
como opción abierta para el futuro (cero costo por petición, pero requiere
un servidor propio siempre encendido si se usa con usuarios reales, no solo
en desarrollo).

## Límite de uso: 8 preguntas garantizadas por persona, por día — con techo dinámico

Groq gratis da ~200.000 tokens al día, compartidos entre **todos** los
usuarios de la plataforma (no por persona, y no se acumula para el día
siguiente si sobra). Estimando ~1.800-3.500 tokens por pregunta (según si es
una consulta simple o un análisis/predicción más pesado), el cupo total
ronda **~80 preguntas al día entre todos**.

**El cupo es por persona, no por negocio.** Si un usuario tiene 2 negocios,
sus preguntas de ambos salen del mismo cupo diario — tener más negocios no
da más presupuesto gratis, porque el presupuesto lo limita cuánta gente usa
la plataforma, no cuántos negocios existen.

El límite no es un número fijo escrito una sola vez, tiene dos partes:

1. **Piso garantizado: 8 preguntas por día, siempre disponibles**, sin
   importar nada más. Pensado para el caso realista de arranque (5 personas
   típico, 7 como máximo, casi siempre con 1 negocio cada una).
2. **Techo dinámico: si sobra cupo del día, se reparte.** El sistema lleva
   la cuenta de cuántas preguntas se hicieron hoy entre todos. Si hay pocos
   negocios de prueba usando la plataforma un día dado y el cupo total no se
   está gastando, quien sigue conectado puede usar más de su piso de 8 —
   para no desperdiciar tokens gratis que de todas formas se pierden a la
   medianoche.
3. **Aviso al usuario**: un mensaje simple cuando le quedan pocas preguntas
   ("te quedan 2 preguntas por hoy") y otro cuando llega al límite,
   explicando que puede seguir al día siguiente.

Se construye en dos pasos: primero la versión simple (el piso fijo de 8 +
el aviso), y después el techo dinámico — para calibrar el "cuánto sobra"
con datos reales de consumo, no adivinándolo dos veces.

El generador de hallazgos del panel **no compite por este cupo**: se
ejecuta una vez por archivo procesado, no una vez por pregunta del usuario.

## Comparación entre negocios (benchmarking), con privacidad

Una herramienta nueva del chatbot/generador de hallazgos que compara un
negocio contra el **promedio de su grupo** (mismo rubro y/o región) —
nunca contra el dato de un negocio puntual.

- **Mínimo 5 negocios activos en ese grupo** antes de mostrar el promedio
  (ese "5" es cuántos negocios están usando la plataforma en ese rubro/
  región en ese momento — no una cifra oficial ni del mercado real). Con
  menos de 5, mostrar el promedio casi equivale a mostrar el dato de uno
  o dos negocios puntuales, y eso no se hace nunca.
- El promedio se calcula aparte (ej. una vez al día), en una tabla propia
  que no guarda a qué negocio pertenece cada venta que entró en el cálculo
  — la herramienta solo lee ese promedio ya listo, nunca las filas
  originales de otro negocio.
- Esta función va a dar poco valor mientras haya pocos negocios de prueba
  en la plataforma; se vuelve más útil mientras más negocios reales la usen.

## Qué se prepara ya (Mes 1–2), sin construir los agentes

- Las herramientas de lectura serán **los mismos endpoints de indicadores** que
  se construyen en el Mes 2. Por eso ese motor se diseña como un catálogo de
  operaciones con lista blanca.
- Tablas `conversaciones` y `mensajes` creadas en el esquema, vacías hasta el
  Mes 3.
- Contrato (OpenAPI) de las rutas `/ia/*` reservado, aunque devuelva respuesta
  de ejemplo.

## Alternativas descartadas

- **Orquestador con su propio LLM decidiendo a qué agente mandar cada
  mensaje:** descartado — duplica el costo en tokens de cada pregunta, y el
  propio chatbot ya resuelve "qué herramienta usar" con tool calling normal.
- **Agente predictivo como conversación separada del chatbot:** descartado
  — el usuario pregunta el "qué pasaría si" en el mismo chat donde pregunta
  cualquier otra cosa; separarlo agrega una pantalla más sin necesidad real.
- **OpenAI/Claude de pago desde el inicio:** descartado por ahora — Groq
  gratis alcanza para el volumen de la tesis y del piloto; la interfaz queda
  lista para cambiar de proveedor cuando haga falta.
