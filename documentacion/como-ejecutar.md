# Cómo ejecutar IVIASENSE

5 situaciones, en este orden:

1. [Probarlo ahora, en este computador](#1-probarlo-ahora-en-este-computador)
2. [Volver a arrancar después de un cambio](#2-volver-a-arrancar-después-de-un-cambio)
3. [Bajarlo de GitHub en un dispositivo nuevo](#3-bajarlo-de-github-en-un-dispositivo-nuevo)
4. [Ponerlo en un servidor nuevo](#4-ponerlo-en-un-servidor-nuevo)
5. [Con Docker, todo junto](#5-con-docker-todo-junto)

---

## 1. Probarlo ahora, en este computador

Ya está todo instalado en esta máquina. Solo hay que prender los 3
programas. Se necesitan **2 terminales**.

**Terminal 1** — servidor + web juntos:

```bash
npm run local
```

**Terminal 2** — servicio de análisis (Python):

```bash
cd aplicaciones/analisis
.venv\Scripts\activate
uvicorn codigo.api.principal:app --reload --reload-dir codigo --port 8000
```

Abre el navegador en **http://localhost:5173**.

Usuario de prueba ya cargado: `demo@iviasense.local` / `demo12345`.

Para apagar: `Ctrl+C` en cada terminal.

---

## 2. Volver a arrancar después de un cambio

### Cambiaste código (un archivo `.ts`, `.tsx` o `.py`)

No hay que hacer nada. Los 3 programas se recargan solos al guardar
(mientras sigan corriendo los comandos de la sección 1).

Si los habías cerrado, simplemente repite la sección 1.

### Cambiaste dependencias (`package.json` o `requisitos.txt`)

```bash
npm install
```

Para el servicio de análisis, con el entorno activado:

```bash
cd aplicaciones/analisis
.venv\Scripts\activate
pip install -r requisitos.txt
```

Después, vuelve a arrancar como en la sección 1.

### Cambiaste el esquema de la base de datos (`prisma/schema.prisma`)

```bash
cd aplicaciones/servidor
npx dotenv -e ../../.env -- prisma migrate dev --name describe_tu_cambio
```

Luego vuelve a arrancar como en la sección 1.

---

## 3. Bajarlo de GitHub en un dispositivo nuevo

### 3.1 Traer el código

```bash
git clone https://github.com/Pans02/IVIASENSE.git
cd IVIASENSE
```

### 3.2 Instalar lo necesario

- [Node.js 20+](https://nodejs.org/)
- [Python 3.11+](https://www.python.org/)
- PostgreSQL 17 (o Docker, solo para la base de datos — ver sección 5)

```bash
npm install
```

```bash
cd aplicaciones/analisis
python -m venv .venv
.venv\Scripts\activate
pip install -r requisitos.txt
cd ../..
```

### 3.3 Crear el archivo `.env` con tus propias claves

El `.env` nunca se sube a GitHub (tiene secretos). Cada dispositivo crea
el suyo:

```bash
cp .env.ejemplo .env
```

Ábrelo y completa:

| Variable | Qué es | Cómo conseguirla |
|---|---|---|
| `POSTGRES_CLAVE` y `DATABASE_URL` | Clave de la base de datos | La misma clave en ambas líneas |
| `CLAVE_TOKEN_ACCESO` | Secreto de sesión | Generar (ver abajo) |
| `CLAVE_TOKEN_REFRESCO` | Secreto de sesión | Generar (ver abajo) |
| `TOKEN_ENTRE_SERVICIOS` | Secreto entre servidor y análisis | Generar (ver abajo) |
| `CLAVE_IA` | Para que funcione el chat/IA | Gratis en [console.groq.com](https://console.groq.com) (empieza con `gsk_`). Para usar otro proveedor (xAI/Grok, OpenRouter, OpenAI) cambia también `PROVEEDOR_IA`; ver `.env.ejemplo` |
| `CLAVE_TAVILY` | Opcional: búsqueda en internet del chat | Gratis en [tavily.com](https://tavily.com) |

Para generar cada clave (repite el comando, cada clave debe ser distinta):

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

### 3.4 Crear la base de datos (solo con PostgreSQL instalado, sin Docker)

Con Docker este paso lo hace el contenedor solo. Con un PostgreSQL local,
una vez, en una terminal (pide la clave del usuario `postgres` que pusiste
al instalar PostgreSQL; `<POSTGRES_CLAVE>` es el valor que quedó en tu `.env`):

```bash
psql -U postgres -h localhost -c "CREATE ROLE iviasense LOGIN CREATEDB CREATEROLE PASSWORD '<POSTGRES_CLAVE>';"
psql -U postgres -h localhost -c "CREATE DATABASE iviasense OWNER iviasense ENCODING 'UTF8' TEMPLATE template0;"
psql -U iviasense -h localhost -d iviasense -f docker/postgres/inicio/01-esquemas-y-roles.sql
psql -U postgres -h localhost -c "ALTER ROLE iviasense NOCREATEROLE;"
```

(El script crea los esquemas `gestion` y `analitica` y los roles
`servidor_app` / `servicio_analisis`; por eso `iviasense` necesita
`CREATEROLE` solo mientras corre.)

### 3.5 Preparar la base de datos y arrancar

```bash
npm run preparar
```

(Esto migra la base de datos y carga datos de ejemplo.)

Luego arranca igual que en la **sección 1**.

---

## 4. Ponerlo en un servidor nuevo

Es el mismo procedimiento que la sección 3, con estas diferencias:

- En el `.env`: `ENTORNO=produccion` y `ORIGENES_PERMITIDOS` con el dominio
  real (no `localhost`).
- El servidor necesita quedar **detrás de HTTPS** (un proxy como Nginx o
  Caddy) — el proyecto no trae esto resuelto todavía.
- No expongas el visor de base de datos (Adminer) a internet.
- Usa un gestor de procesos (`pm2`, `systemd`) para que los 3 programas se
  reinicien solos si el servidor se reinicia o un programa se cae.

> Este proyecto está pensado para desarrollo/demo. La forma más realista de
> llevarlo a un servidor hoy es con **Docker** (sección 5): empaqueta los 3
> programas igual en cualquier máquina, y es la base sobre la que se
> agregarían el proxy HTTPS y el gestor de procesos de arriba.

---

## 5. Con Docker, todo junto

Un solo requisito: **Docker Desktop** instalado y abierto.

```bash
git clone https://github.com/Pans02/IVIASENSE.git
cd IVIASENSE
cp .env.ejemplo .env
```

Completa en `.env` las mismas claves de la tabla de la sección 3.3.

Arrancar (primera vez, o si cambiaron dependencias):

```bash
docker compose up --build
```

Las siguientes veces, para probar o mostrar sin tocar nada:

```bash
docker compose up
```

| Servicio | Dirección |
|---|---|
| Web (interfaz) | http://localhost:5173 |
| Servidor / API | http://localhost:4000/api/estado |
| Servicio de análisis | http://localhost:8000/estado |
| Visor de la base de datos (Adminer) | http://localhost:8080 |

Usuario de prueba ya cargado: `demo@iviasense.local` / `demo12345`.

Todo se migra y carga solo al arrancar — no hay pasos manuales extra.

Para apagar:

```bash
docker compose down
```

(La base de datos no se borra. Para borrarla también: `docker compose down -v`.)
