# Imagen de desarrollo del servidor (Node + Express + TypeScript).
# El codigo se monta como volumen, asi que se recarga solo al guardar.

FROM node:22-slim

# Prisma necesita openssl.
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Primero solo los manifiestos, para aprovechar la cache de Docker.
COPY package.json package-lock.json ./
COPY aplicaciones/servidor/package.json ./aplicaciones/servidor/
COPY aplicaciones/web/package.json ./aplicaciones/web/
COPY compartido/tipos/package.json ./compartido/tipos/
# El esquema de Prisma se necesita antes de "npm ci" porque el postinstall
# del servidor ejecuta "prisma generate".
COPY aplicaciones/servidor/prisma ./aplicaciones/servidor/prisma/

RUN npm ci

# Ahora el resto del codigo.
COPY . .

EXPOSE 4000

CMD ["npm", "run", "desarrollo", "--workspace", "@iviasense/servidor"]
