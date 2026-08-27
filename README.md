# IVIASENSE

Plataforma web para que dueños de negocios pequeños (PYMEs) suban sus datos de
Excel, CSV o bases de datos, los centralicen y obtengan un panel con información
clara, además de un asistente de inteligencia artificial que responde preguntas
en lenguaje sencillo, hace predicciones y sugiere acciones.

> Este proyecto es la parte práctica de una tesis. La descripción completa está
> en [documentacion/ficha-del-proyecto.md](documentacion/ficha-del-proyecto.md).

## Qué hace, en una frase

Datos del negocio → se cargan → se limpian → se guardan → se analizan → la IA los
interpreta → se simulan escenarios → se recomiendan acciones → se muestran en un
panel → el dueño decide.

## Estructura del repositorio

| Carpeta | Contenido |
|---|---|
| `aplicaciones/web/` | Interfaz web (React). Lo que ve y usa el dueño del negocio. |
| `aplicaciones/servidor/` | Servidor y API (Node + Express + TypeScript). Usuarios, negocios, archivos, seguridad. |
| `aplicaciones/analisis/` | Servicio de datos (Python). Limpieza de datos, cálculo de indicadores y los agentes de IA. |
| `compartido/` | Código compartido entre la web y el servidor (tipos y contratos de la API). |
| `base-de-datos/` | Vistas SQL de análisis y datos iniciales (calendario, ejemplos). |
| `docker/` | Definiciones de contenedores. |
| `documentacion/` | Ficha del proyecto, decisiones tomadas, arquitectura y modelo de datos. |

## Poner en marcha (desarrollo)

Requisitos: Node 20 o superior, Python 3.11 o superior, Docker.

```bash
# 1. Copiar la plantilla de variables de entorno
cp .env.ejemplo .env

# 2. Levantar la base de datos (PostgreSQL) y su visor web
docker compose up -d          # o: npm run base-de-datos

# 3. Instalar dependencias de la web y el servidor
npm install

# 4. Arrancar el servidor (http://localhost:4000)
npm run servidor

# 5. En otra terminal, arrancar la web (http://localhost:5173)
npm run web
```

Servicio de análisis (Python), en otra terminal:

```bash
cd aplicaciones/analisis
python -m venv .venv
.venv\Scripts\activate           # Windows
pip install -r requisitos.txt
uvicorn codigo.api.principal:app --reload --port 8000
```

Comprobaciones rápidas:

- Servidor: http://localhost:4000/api/estado
- Análisis: http://localhost:8000/estado
- Visor de la base de datos: http://localhost:8080 (Adminer)

Pruebas: `npm run pruebas` (web y servidor) · `pytest` dentro de `aplicaciones/analisis`.

## Metodología

Desarrollo **incremental basado en RUP**: cada mes se entrega algo que funciona y
se ajusta con el usuario. Ver [documentacion/decisiones/0001-metodologia.md](documentacion/decisiones/0001-metodologia.md).

## Estado actual

Mes 1 en curso — construyendo la base técnica (la "carcasa") del sistema.
Ver [documentacion/plan-mes-1-y-2.md](documentacion/plan-mes-1-y-2.md).
