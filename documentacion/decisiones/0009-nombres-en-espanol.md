# 0009 — Nombres en español, simples y obvios

## Decisión

Las carpetas y archivos que creamos nosotros se nombran **en español**, con
palabras **simples y fáciles de entender**, evitando jerga técnica y siglas
cuando hay una alternativa clara.

Ejemplos:

| En vez de | Usamos |
|---|---|
| `apps/` | `aplicaciones/` |
| `backend` / `api` | `servidor/` |
| `frontend` | `web/` |
| `shared/` | `compartido/` |
| `src/` | `codigo/` |
| `middleware/` | `seguridad/` (cuando aplica) |
| `staging_datos` | `datos_en_bruto` |
| `dashboard` | `panel` |
| `docs/adr/` | `documentacion/decisiones/` |

## Excepciones

Se conservan los nombres que impone una herramienta o que son un estándar
universal y cambiarlos causaría más confusión que claridad:

- `docker-compose.yml`, `package.json`, `README.md`, `.gitignore`, `.env`
- `prisma/`, `node_modules/`
- Términos ya asentados incluso en código en español: `token`, `hook`, `commit`,
  `endpoint`, `Docker`.

## Motivo

El proyecto lo mantiene una persona que prefiere leer la estructura sin traducir
mentalmente. La claridad al abrir el repositorio vale más que seguir la
convención en inglés.
