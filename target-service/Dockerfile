FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY src ./src
RUN mkdir -p uploads/targets
EXPOSE 3002
CMD ["node", "src/app.js"]
