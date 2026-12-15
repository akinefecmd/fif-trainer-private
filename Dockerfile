FROM node:24-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY server ./server
# Gemeinsame Logik (Auswertung, Fortschritts-Abgleich) – der Fragenkatalog liegt in server/catalog/
COPY shared ./shared
ENV NODE_ENV=production
ENV PORT=8787
ENV DATA_DIR=/var/data
EXPOSE 8787
CMD ["node", "server/index.mjs"]
