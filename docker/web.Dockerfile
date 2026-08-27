# Imagen de desarrollo de la web (React + Vite).
# El codigo se monta como volumen, asi que se recarga solo al guardar.

FROM node:22-slim

WORKDIR /app

COPY package.json package-lock.json ./
COPY aplicaciones/servidor/package.json ./aplicaciones/servidor/
COPY aplicaciones/web/package.json ./aplicaciones/web/
COPY compartido/tipos/package.json ./compartido/tipos/
# "npm ci" instala todos los espacios de trabajo y lanza el postinstall del
# servidor ("prisma generate"), que necesita el esquema.
COPY aplicaciones/servidor/prisma ./aplicaciones/servidor/prisma/

RUN npm ci

COPY . .

EXPOSE 5173

CMD ["npm", "run", "desarrollo", "--workspace", "@iviasense/web", "--", "--host"]
