# 0002 — Arquitectura general

## Decisión

Tres servicios que se comunican por API REST, más una base de datos compartida.

```
┌─────────────┐     HTTP/JSON      ┌──────────────┐
│  web        │ ────────────────►  │  servidor    │
│  (React)    │ ◄──────────────── │  (Node/API)  │
└─────────────┘                    └──────┬───────┘
                                          │ HTTP/JSON (red interna)
                                          │ + token entre servicios
                                          ▼
                                   ┌──────────────┐
                                   │  analisis    │
                                   │  (Python)    │
                                   └──────┬───────┘
                                          │
                          ┌───────────────┴───────────────┐
                          ▼                               ▼
                 ┌──────────────────┐          ┌──────────────────┐
                 │ PostgreSQL       │          │ PostgreSQL       │
                 │ esquema gestion  │          │ esquema analitica│
                 └──────────────────┘          └──────────────────┘
```

- **web:** interfaz de usuario. No habla directamente con la base de datos.
- **servidor:** dueño de la lógica de negocio, la seguridad y el acceso a datos
  operativos. Es el único que expone una API al navegador.
- **analisis:** procesa datos (ETL), calcula indicadores y aloja los agentes de
  IA. Solo lo llama el servidor, nunca el navegador.
- **base de datos:** una instancia PostgreSQL con dos esquemas separados
  (ver decisión 0003).

## Motivo

- Cada servicio usa el lenguaje adecuado a su tarea (JavaScript/TypeScript para
  la API web, Python para datos y machine learning).
- El servicio de análisis queda aislado detrás del servidor: más fácil de
  proteger.
- Coincide con lo que plantea el documento de la tesis.

## Comunicación servidor ↔ análisis

- API REST por la red interna de Docker.
- Cabecera con un **token entre servicios** compartido; el servicio de análisis
  no se publica hacia afuera.
- Los trabajos largos (procesar un archivo) se siguen con la tabla `procesos`:
  el servidor crea el proceso, el análisis lo va actualizando, la web consulta
  su estado.
- Más adelante (Mes 4) se puede añadir una cola (Redis) sin cambiar esa interfaz.
