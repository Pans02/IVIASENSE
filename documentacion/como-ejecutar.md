# Cómo ejecutar IVIASENSE

Esta guía está pensada para que puedas arrancar la plataforma sin ayuda,
en cualquiera de estas 3 situaciones:

1. **Primera vez en un dispositivo nuevo** (otro computador, nunca lo
   corriste ahí antes).
2. **Ya lo tenías corriendo acá y acabas de cambiar código** (propio o
   bajado con `git pull`).
3. **Solo quieres probarlo o mostrarlo**, sin haber cambiado nada.

En los tres casos hay dos caminos: **Docker** (recomendado — un solo
comando, igual en Windows/Mac/Linux) o **manual** (sin Docker para los 3
programas, útil si Docker da problemas o quieres depurar desde el editor).

---

## 0. Requisitos, según el camino que elijas

| | Con Docker | Manual |
|---|---|---|
| Siempre | [Git](https://git-scm.com/) | Git |
| Para levantar todo | [Docker Desktop](https://www.docker.com/products/docker-desktop/) | — |
| Para el servidor y la web | (ya viene en la imagen) | [Node.js 20+](https://nodejs.org/) |
| Para el servicio de análisis | (ya viene en la imagen) | [Python 3.11+](https://www.python.org/) |
| Base de datos | (ya viene en la imagen) | Docker solo para esto, o un PostgreSQL 17 instalado |

Si no sabes cuál elegir: usa **Docker**. Es la forma con la que de verdad se
probó el proyecto de punta a punta, y evita instalar Node/Python/Postgres a
mano.

---

## 1. Primera vez en un dispositivo nuevo

### 1.1 Traer el código

```bash
git clone https://github.com/Pans02/IVIASENSE.git
cd IVIASENSE
```

### 1.2 Crear tu propio `.env`

El archivo `.env` **nunca se sube a GitHub** (tiene las claves reales) —
cada dispositivo necesita crear el suyo a partir de la plantilla:

```bash
cp .env.ejemplo .env            # Windows (PowerShell): copy .env.ejemplo .env
```

Ábrelo y completa, como mínimo, estas 4 líneas (las demás ya traen un valor
que funciona para desarrollo):

| Variable | Qué poner |
|---|---|
| `POSTGRES_CLAVE` **y** `DATABASE_URL` | La misma clave larga y aleatoria en los dos lugares (`DATABASE_URL` la repite dentro de la URL) |
| `CLAVE_TOKEN_ACCESO` | Una cadena aleatoria de 32+ caracteres |
| `CLAVE_TOKEN_REFRESCO` | Otra cadena aleatoria distinta, 32+ caracteres |
| `TOKEN_ENTRE_SERVICIOS` | Otra cadena aleatoria distinta, 32+ caracteres |
| `CLAVE_IA` | Tu API key de [console.groq.com](https://console.groq.com) (gratis) — sin esto, el panel funciona pero el chat y los hallazgos automáticos no |
| `CLAVE_TAVILY` | Opcional. API key de [tavily.com](https://tavily.com) (gratis) — sin esto, el chat funciona igual, solo sin la herramienta de "buscar en internet" |

Para generar una cadena aleatoria (repite el comando para cada una, son
distintas entre sí):

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

> Fuera del modo `desarrollo`, el servidor directamente **no arranca** si
> detecta que alguna de estas claves quedó con el valor de ejemplo —
> es intencional, para no correr nunca con secretos de plantilla.

### 1.3 Arrancar — Opción Docker (recomendada)

```bash
docker compose up --build
```

La primera vez construye las 3 imágenes propias (servidor, web, análisis) y
descarga las 2 ya hechas (Postgres, Adminer) — tarda unos minutos. El
servidor, al arrancar, **aplica las migraciones** y **carga los datos de
ejemplo** solo, sin que tengas que hacer nada a mano.

| Servicio | Dirección |
|---|---|
| Web (interfaz) | http://localhost:5173 |
| Servidor / API | http://localhost:4000/api/estado |
| Servicio de análisis | http://localhost:8000/estado |
| Visor de la base de datos (Adminer) | http://localhost:8080 |

Usuario de ejemplo ya creado: `demo@iviasense.local` / `demo12345`.

> Si Docker Desktop da errores tipo "unable to start" o "read-only file
> system": reinícialo (o "Troubleshoot → Clean / Purge data") y reintenta.
> Mientras tanto, usa la Opción manual de abajo.

### 1.4 Arrancar — Opción manual (sin Docker para los programas)

Solo la base de datos usa Docker aquí (o un PostgreSQL 17 ya instalado en
el dispositivo, apuntado por `DATABASE_URL`):

```bash
# Base de datos
docker compose up -d base-de-datos visor-base-de-datos   # o: npm run base-de-datos

# Servidor y web (Node) — instala, migra y carga datos de ejemplo
npm install
npm run preparar                # = instalar + migrar + vistas + datos-iniciales
npm run servidor                # http://localhost:4000
```

En otra terminal, la web:

```bash
npm run web                     # http://localhost:5173
```

Y en una tercera terminal, el servicio de análisis (Python):

```bash
cd aplicaciones/analisis
python -m venv .venv
.venv\Scripts\activate           # Windows; en Mac/Linux: source .venv/bin/activate
pip install -r requisitos.txt
uvicorn codigo.api.principal:app --reload --port 8000
```

Atajo para servidor+web juntos, en una sola terminal: `npm run local`
(el servicio de análisis igual necesita su propia terminal, por el venv).

---

## 2. Ya lo tenías corriendo acá y cambiaste algo

Primero, si el cambio viene de otra persona (o de otro dispositivo tuyo):

```bash
git pull
```

Después, según **qué** cambió:

### 2.1 Cambiaste solo código (lo normal: un archivo `.ts`, `.tsx` o `.py`)

**No hace falta hacer nada especial.** Los 3 programas ya corren con
recarga automática:

- Con Docker: el código está montado como volumen; al guardar, el programa
  dentro del contenedor se recarga solo (igual que si no estuviera en
  Docker). No hace falta `docker compose down` ni `up` de nuevo.
- Manual: `npm run servidor` / `npm run web` (Vite y el servidor en modo
  desarrollo) y `uvicorn --reload` ya recargan solos al guardar.

### 2.2 Cambiaron las dependencias (`package.json`, `requisitos.txt`) o un `Dockerfile`

Hay que reconstruir:

```bash
docker compose up --build
```

Manual: `npm install` de nuevo (y `pip install -r requisitos.txt` si fue el
servicio de análisis).

### 2.3 Cambió el esquema de la base de datos (`prisma/schema.prisma`)

Si el cambio es tuyo (agregaste una tabla o columna), genera la migración
**una sola vez**, dentro del contenedor del servidor (evita el problema de
puerto si el dispositivo ya tiene un PostgreSQL propio instalado — ver
sección 5):

```bash
docker compose exec servidor npx prisma migrate dev --name describe_tu_cambio --schema aplicaciones/servidor/prisma/schema.prisma
```

Esto crea una carpeta nueva en `aplicaciones/servidor/prisma/migrations/`
que sí se sube a GitHub. Cualquier otro dispositivo que haga `git pull` y
vuelva a arrancar (`docker compose up`, sin necesitar `--build` solo por
esto) la recibe y la aplica solo — el comando del servicio `servidor` ya
corre `prisma migrate deploy` en cada arranque.

Manual, equivalente (genera la migración nueva):

```bash
cd aplicaciones/servidor
npx dotenv -e ../../.env -- prisma migrate dev --name describe_tu_cambio
```

En ambos casos, `npm run migrar` (que usa `prisma migrate deploy`) es solo
para **aplicar** migraciones que ya existen — no genera una nueva.

---

## 3. Solo quieres probarlo o mostrarlo (sin cambiar nada)

Si ya construiste las imágenes antes en este mismo dispositivo, no hace
falta `--build` de nuevo — arranca directo, en segundos:

```bash
docker compose up
```

Abre http://localhost:5173 y entra con el usuario de ejemplo
(`demo@iviasense.local` / `demo12345`), que ya tiene un negocio con datos
de muestra cargados. Para una demo en limpio sin tocar nada más, con eso
alcanza.

Si es la **primera vez** en ese dispositivo (nunca se construyeron las
imágenes ahí), sigue la sección 1 una vez — después de esa primera vez,
ya puedes usar este `docker compose up` simple para todas las siguientes.

Para terminar la demo:

```bash
docker compose down             # o: npm run parar
```

Esto apaga los contenedores pero conserva los datos (el volumen de la base
de datos no se borra) — la próxima vez arranca con todo igual a como
quedó.

---

## 4. Pruebas y verificación

Antes de confiar en un cambio (o antes de subirlo a GitHub):

```bash
npm run revisar-tipos           # TypeScript: servidor + web
npm run pruebas                 # pruebas automáticas: servidor + web
cd aplicaciones/analisis && pytest   # pruebas del servicio de análisis
```

Las tres deben quedar en verde. Es exactamente lo mismo que corre solo el
robot de `.github/workflows/ci.yml` en cada cambio subido a GitHub.

---

## 5. Problemas comunes

**Puerto 5432 ocupado / "address already in use".** Si el dispositivo ya
tiene un PostgreSQL propio instalado, también usa el puerto 5432 y puede
chocar con el de Docker. Por eso las pruebas y migraciones de este
proyecto se corren siempre *dentro* del contenedor del servidor
(`docker compose exec servidor ...`), nunca sueltas desde el computador.
Si de verdad necesitas liberar el puerto, detén el servicio de Postgres
nativo o cambia `POSTGRES_PUERTO` en `.env`.

**Docker Desktop no arranca o da "read-only file system".** Reinícialo, o
usa "Troubleshoot → Clean / Purge data" desde su propio menú, y reintenta
`docker compose up --build`. Mientras tanto, la Opción manual (sección 1.4)
no depende de Docker Desktop para los 3 programas.

**El chat o los hallazgos automáticos no responden.** Revisa que `CLAVE_IA`
esté completa en `.env` — sin ella, el panel y la carga de archivos
funcionan igual, pero la IA no tiene con qué conectarse a Groq.

**Volver a cero, incluida la base de datos:**

```bash
docker compose down -v
docker compose up --build
```

Esto borra también el volumen de Postgres — la próxima vez que arranque,
vuelve a crear las tablas y el negocio de ejemplo desde cero.

---

## Comprobar que todo está conectado

Abre http://localhost:5173. En la tarjeta "Estado del sistema" debe verse:

- Servidor: **conectado**
- Base de datos: **conectada**
- Datos de ejemplo: **1** negocio, un calendario completo y ventas de
  muestra.
