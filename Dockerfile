FROM node:22-bookworm-slim

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --include=dev

COPY . .
RUN npm run build:windows

ENV HOST=0.0.0.0
ENV PORT=11155
ENV WRANGLER_LOG_PATH=.wrangler/wrangler.log
ENV CI=true

EXPOSE 11155

CMD ["sh", "-c", "npm run db:migrate:windows && exec npm run start:windows -- -H 0.0.0.0 -p 11155"]
