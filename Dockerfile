# Build stage
FROM node:20 AS builder

WORKDIR /app

COPY package*.json ./
RUN npm install

RUN npx playwright install --with-deps 
COPY . .

RUN npx prisma generate
RUN npm run build

# Production stage
FROM node:20

WORKDIR /app

COPY --from=builder /app ./

ENV NODE_ENV=production
ENV PORT=3000

EXPOSE 3000

CMD ["npm", "start"]