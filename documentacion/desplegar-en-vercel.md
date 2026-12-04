# Desplegar IVIASENSE en Vercel + Supabase

Cómo publicar la plataforma en internet, gratis:

| Pieza | Dónde corre |
|---|---|
| Web (React) + Servidor (Express) | Proyecto de Vercel **`iviasense`** (raíz del repo, `vercel.json`) |
| Análisis (FastAPI, Python) | Proyecto de Vercel **`iviasense-analisis`** (carpeta `aplicaciones/analisis`, su propio `vercel.json`) |
| Base de datos (PostgreSQL) | Supabase |
| Archivos subidos (Excel/CSV) | Supabase Storage, bucket privado `archivos` |

**Por qué dos proyectos de Vercel:** Vercel no logra compilar funciones de Node
y de Python en el mismo proyecto. El entorno de Python que crea al compilar
trae un enlace simbólico (`.venv/lib64 -> lib`) que rompe la compilación de la
función de Node con `File .../.vercel/python/.venv/lib does not exist`
(comprobado reproduciendo `vercel build` 68 en Linux con Docker: cada uno por
separado compila; juntos, falla siempre, porque Vercel compila Python antes).

La web y el servidor comparten dirección (`https://iviasense.vercel.app`), así
que la cookie de sesión (`SameSite=Strict`) funciona igual que en local. El
navegador nunca habla con el proyecto de análisis: solo el servidor lo llama,
con el `TOKEN_ENTRE_SERVICIOS`.

En tu computador nada cambia: si `SUPABASE_URL` está vacía, los archivos se
guardan en la carpeta `almacenamiento/` de siempre.

## 1. Supabase (una sola vez)

1. Crea el proyecto en [supabase.com](https://supabase.com).
2. **Connect** → copia:
   - *Transaction pooler* (puerto **6543**) → para Vercel. Agrégale al final
     `?pgbouncer=true&connection_limit=1`.
   - *Session pooler* (puerto **5432**) → solo para preparar la base desde tu PC.
3. **Project Settings → API Keys** → copia la *Project URL* y la clave
   *secret* / *service_role* (secreta).
4. Prepara la base desde tu PC (con la URL de sesión, puerto 5432):

   ```bash
   cd aplicaciones/servidor
   # Windows PowerShell:  $env:DATABASE_URL="<session pooler>"; $env:ENTORNO="produccion"
   npx prisma migrate deploy
   npx tsx prisma/aplicar-vistas.ts
   npx tsx prisma/datos-iniciales.ts     # calendario; con ENTORNO=produccion no crea el usuario demo
   ```

   No uses `docker/postgres/inicio/01-esquemas-y-roles.sql` en Supabase: crea
   roles con contraseñas de ejemplo. Las migraciones ya crean los esquemas.
5. **Storage → New bucket** → nombre `archivos`, **privado**.
6. Los esquemas `gestion` y `analitica` **no** deben estar expuestos en la
   *Data API* (por defecto no lo están).

## 2. Vercel: proyecto del análisis (`iviasense-analisis`) — primero

1. **Add New → Project** → importa el repositorio.
2. **Project Name:** `iviasense-analisis`.
3. **Root Directory:** `aplicaciones/analisis` (botón *Edit*).
4. **Environment Variables:** pega el contenido de
   `.env.produccion-analisis.local` (no se sube a GitHub).
5. **Deploy.** Al terminar, copia su dirección (ej.
   `https://iviasense-analisis.vercel.app`).

## 3. Vercel: proyecto principal (`iviasense`)

1. **Add New → Project** → el mismo repositorio, **Root Directory `./`**.
2. **Environment Variables:** pega el contenido de `.env.produccion.local`,
   con `ANALISIS_URL` = la dirección del paso 2.5.
3. **Deploy.**

Cada `git push` a `main` vuelve a publicar los dos proyectos.

| Variable | `iviasense` | `iviasense-analisis` |
|---|---|---|
| `ENTORNO=produccion` | ✓ | ✓ |
| `DATABASE_URL` (pooler 6543 + `?pgbouncer=true&connection_limit=1`) | ✓ | ✓ |
| `TOKEN_ENTRE_SERVICIOS` (el mismo en los dos) | ✓ | ✓ |
| `SUPABASE_URL`, `SUPABASE_CLAVE_SERVICIO`, `SUPABASE_BUCKET` | ✓ | ✓ |
| `CLAVE_TOKEN_ACCESO`, `CLAVE_TOKEN_REFRESCO` | ✓ | |
| `ANALISIS_URL` (dirección del proyecto de análisis) | ✓ | |
| `CONFIAR_EN_PROXY=true`, `MAX_ARCHIVO_MB=4` | ✓ | |
| `PROVEEDOR_IA`, `CLAVE_IA`, `CLAVE_TAVILY` | | ✓ |

`ORIGENES_PERMITIDOS` no hace falta: el servidor usa la dirección de
producción de Vercel (`VERCEL_PROJECT_PRODUCTION_URL`).

Para cada secreto nuevo: `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`

## Límites del plan gratuito

- Archivos de hasta **4 MB** (límite de Vercel por petición).
- Las librerías de Python (pandas, etc.) superan el tamaño estándar de una
  función; Vercel las instala al arrancar, así que la primera petición tras un
  rato sin uso puede tardar algunos segundos más.
- Supabase gratis **pausa el proyecto tras 7 días sin uso**; se reactiva desde
  su panel.
- Groq gratis: ~200.000 tokens/día y 8.000 por minuto (ver decisión 0005).
- El plan Hobby de Vercel es para uso no comercial (tesis y piloto).
