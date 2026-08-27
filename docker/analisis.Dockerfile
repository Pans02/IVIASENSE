# Imagen de desarrollo del servicio de analisis (Python + FastAPI).
# El codigo se monta como volumen, asi que se recarga solo al guardar.

FROM python:3.12-slim

WORKDIR /app

COPY requisitos.txt ./
RUN pip install --no-cache-dir -r requisitos.txt

COPY . .

EXPOSE 8000

CMD ["uvicorn", "codigo.api.principal:app", "--host", "0.0.0.0", "--port", "8000", "--reload"]
