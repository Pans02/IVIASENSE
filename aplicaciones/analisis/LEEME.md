# analisis

Servicio de datos e inteligencia artificial de IVIASENSE. Python + FastAPI.

Un solo servicio que hace: limpieza de datos (ETL), cálculo de indicadores,
modelos de predicción y los agentes de IA.

Solo lo llama el servidor (con un token entre servicios). No se publica al
exterior. Escribe en el esquema `analitica` de la base de datos.

## Estructura prevista

```
codigo/
  api/               Rutas FastAPI: estado, etl, indicadores, ia (Mes 3)
  procesamiento/     ETL: extraccion, limpieza, validacion, normalizacion, transformacion, carga
  analitica/         Cálculo de indicadores, tendencias, anomalías
  modelos/           Machine learning (Mes 3)
  ia/                Agentes (Mes 3): orquestador, analista, chatbot, predictivo, herramientas, instrucciones
  base_de_datos/     Conexión SQLAlchemy y escritura en el esquema analitica
  nucleo/            Configuración, registro de eventos, token entre servicios
  esquemas/          Modelos de datos de entrada y salida (Pydantic)
pruebas/
```

## Puesta en marcha (se completa en la Semana 2 del Mes 1)

```bash
python -m venv .venv
# Windows:  .venv\Scripts\activate
pip install -r requisitos.txt
uvicorn codigo.api.principal:app --reload --port 8000
```
