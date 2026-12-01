# HOF-ONE na Fly.io (a kdekoli jinde, kde běží Docker): jen Node, žádné závislosti
FROM node:22-alpine
WORKDIR /app
COPY . .
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8080 HOF_DATA=/data/db.json
EXPOSE 8080
CMD ["node", "server.js"]
