FROM node:20-slim

# Install system dependencies for Playwright
# These are required to actually run the browser in a headless environment
RUN apt-get update && apt-get install -y \
    wget \
    gnupg \
    libnss3 \
    libnspr4 \
    libatk1.0-0 \
    libatk-bridge2.0-0 \
    libcups2 \
    libdrm2 \
    libxkbcommon0 \
    libxcomposite1 \
    libxdamage1 \
    libxext6 \
    libxfixes3 \
    libxrandr2 \
    libgbm1 \
    libasound2 \
    libpangocairo-1.0-0 \
    libfontconfig1 \
    libxss1 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Set environment variable to store browsers inside the app directory
# This makes it easier to manage in Docker and ensures they are copied/available
ENV PLAYWRIGHT_BROWSERS_PATH=/app/pw-browsers

COPY package*.json ./
RUN npm install

# Install only Chromium to keep image size manageable
# '--with-deps' is less reliable in some slim images, so we install only the browser here
# and rely on the apt-get install above for the libraries.
RUN npx playwright install chromium

COPY . .

# Generate Prisma client
RUN npx prisma generate

# Build the application with bounded memory to prevent OOM SIGKILL (code 137)
ENV NODE_OPTIONS="--max-old-space-size=1536"
RUN npm run build

ENV NODE_ENV=production
ENV PORT=3000

# Ensure browsers are accessible
RUN chmod -R 777 /app/pw-browsers

EXPOSE 3000

CMD ["npm", "start"]