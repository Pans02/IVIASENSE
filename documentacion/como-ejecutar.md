# Cómo ejecutar IVIASENSE

Hay dos formas. La recomendada es la primera: **un solo comando**.

---

## Opción 1 — Todo con un comando (Docker)

Requisito: **Docker Desktop instalado y funcionando**.

```bash
# La primera vez (o cuando cambian dependencias): construye y arranca todo
docker compose up --build

# Las siguientes veces
docker compose up

# Para detener todo
docker compose down            # o:  npm run parar
```

Esto levanta, en la misma red:

| Servicio | Dirección |
|---|---|
| Web (interfaz) | http://localhost:5173 |
| Servidor / API | http://localhost:4000/api/estado |
| Servicio de análisis | http://localhost:8000/estado |
| Visor de la base de datos (Adminer) | http://localhost:8080 |

El servidor, al arrancar, **aplica las migraciones** y **carga los datos de
ejemplo** automáticamente. El código se monta como volumen, así que al guardar un
archivo el servicio se recarga solo.

Usuario de ejemplo: `demo@iviasense.local` / `demo12345`

> Si Docker Desktop da errores tipo "unable to start" o "read-only file system",
> reinícialo (o usa "Troubleshoot → Clean / Purge data") y vuelve a intentarlo.
> Mientras tanto puedes usar la Opción 2.

---

## Opción 2 — Manual (sin Docker para las aplicaciones)

Útil si Docker no está disponible. Solo la base de datos necesita Docker (o una
instalación local de PostgreSQL).

```bash
# 1. Variables de entorno
cp .env.ejemplo .env

# 2. Base de datos
docker compose up -d base-de-datos visor-base-de-datos    # o: npm run base-de-datos

# 3. Dependencias de web y servidor
npm install

# 4. Migraciones y datos de ejemplo
npm run datos-iniciales            # crea las tablas ya está hecho; esto carga datos
#   (si es la primera vez y faltan tablas:  cd aplicaciones/servidor && npm run migrar)

# 5. Servidor  (http://localhost:4000)
npm run servidor

# 6. En otra terminal: web  (http://localhost:5173)
npm run web
```

Servicio de análisis (Python), en otra terminal:

```bash
cd aplicaciones/analisis
python -m venv .venv
.venv\Scripts\activate            # Windows
pip install -r requisitos.txt
uvicorn codigo.api.principal:app --reload --port 8000
```

---

## Pruebas

```bash
npm run pruebas                    # web + servidor
cd aplicaciones/analisis && pytest # servicio de análisis
```

---

## Comprobar que todo está conectado

Abre http://localhost:5173. En la tarjeta "Estado del sistema" debe verse:

- Servidor: **conectado**
- Base de datos: **conectada**
- Datos de ejemplo: **1** negocio, **1826** días de calendario, **15** ventas
