# Desplegar IVIASENSE en Vercel + Supabase

Cómo publicar la plataforma en internet, gratis:

| Pieza | Dónde corre |
|---|---|
| Web (React) | Vercel, archivos estáticos |
| Servidor (Express) | Vercel, función `api/servidor.ts` → atiende `/api/*` |
| Análisis (FastAPI) | Vercel, función `api/analisis.py` → atiende `/interno/analisis/*` |
| Base de datos (PostgreSQL) | Supabase |
| Archivos subidos (Excel/CSV) | Supabase Storage, bucket privado `archivos` |

Todo queda bajo **una sola dirección** (`https://<tu-proyecto>.vercel.app`):
la cookie de sesión (`SameSite=Strict`) sigue funcionando igual que en local.
En tu computador nada cambia: si `SUPABASE_URL` está vacía, los archivos se
guardan en la carpeta `almacenamiento/` de siempre.

## 1. Supabase (una sola vez)

1. Crea el proyecto en [supabase.com](https://supabase.com) (región São Paulo).
2. **Connect** → copia:
   - *Transaction pooler* (puerto **6543**) → para Vercel. Agrégale al final
     `?pgbouncer=true&connection_limit=1`.
   - *Session pooler* (puerto **5432**) → solo para preparar la base desde tu PC.
3. **Project Settings → API** → copia la *Project URL* y la clave
   *service_role* (secreta).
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
5. **Storage → New bucket** → nombre `archivos`, **privado** (no público).
6. **Project Settings → Data API**: los esquemas `gestion` y `analitica` **no**
   deben estar en "Exposed schemas" (por defecto no lo están). Así nadie puede
   leer las tablas desde fuera; solo el servidor y el análisis, con la URL de
   conexión.

## 2. Vercel

1. En [vercel.com](https://vercel.com) → **Add New → Project** → importa el
   repositorio de GitHub. No cambies nada de "Build settings": lo lee de
   `vercel.json`.
2. **Environment Variables** (Production) — se pueden pegar todas juntas:

   | Variable | Valor |
   |---|---|
   | `ENTORNO` | `produccion` |
   | `DATABASE_URL` | Transaction pooler (6543) + `?pgbouncer=true&connection_limit=1` |
   | `CLAVE_TOKEN_ACCESO`, `CLAVE_TOKEN_REFRESCO`, `TOKEN_ENTRE_SERVICIOS` | Nuevas, distintas a las de tu PC (ver abajo) |
   | `ORIGENES_PERMITIDOS` | No hace falta: se usa la dirección de producción de Vercel |
   | `ANALISIS_URL` | No hace falta: `https://<dirección de Vercel>/interno/analisis` automático |
   | `CONFIAR_EN_PROXY` | `true` |
   | `MAX_ARCHIVO_MB` | `4` (Vercel no acepta peticiones de más de 4,5 MB) |
   | `SUPABASE_URL`, `SUPABASE_CLAVE_SERVICIO` | De Supabase (paso 1.3) |
   | `SUPABASE_BUCKET` | `archivos` |
   | `PROVEEDOR_IA`, `CLAVE_IA` | `groq` y tu clave `gsk_...` |
   | `CLAVE_TAVILY` | Opcional |

   Para cada secreto: `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`

3. **Deploy**. Cada `git push` a `main` vuelve a publicar solo.

## Límites del plan gratuito

- Archivos de hasta **4 MB** (límite de Vercel por petición).
- Cada petición puede durar hasta 5 minutos (`maxDuration` en `vercel.json`):
  sobra para el ETL + hallazgos.
- Supabase gratis **pausa el proyecto tras 7 días sin uso**; se reactiva desde
  su panel.
- Groq gratis: ~200.000 tokens/día y 8.000 por minuto, compartidos por todos
  los usuarios (ver decisión 0005).
- El plan Hobby de Vercel es para uso no comercial (sirve para la tesis y un
  piloto).
