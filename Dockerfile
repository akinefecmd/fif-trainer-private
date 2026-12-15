FROM node:24-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY server ./server
# Fragenkatalog: der Server wertet Tests damit selbst aus
COPY src/data/content.json ./src/data/content.json
ENV NODE_ENV=production
ENV PORT=8787
ENV DATA_DIR=/var/data
EXPOSE 8787
CMD ["node", "server/index.mjs"]
