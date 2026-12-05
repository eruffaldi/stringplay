FROM node:20-alpine AS base
WORKDIR /app
COPY package*.json tsconfig.json ./
RUN npm ci
COPY src/ ./src/
COPY scripts/ ./scripts/

# Test Stage
FROM base AS test
RUN npm run typecheck && npm test

# Dev Stage (watch + server su :3000)
FROM base AS dev
EXPOSE 3000
CMD ["npm", "run", "dev"]

# Builder Stage
FROM base AS builder
RUN npm run typecheck && npm test && npm run build
