FROM mcr.microsoft.com/playwright:v1.59.1-jammy
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
RUN npx playwright install chromium
COPY . .
RUN npm run build
ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000
CMD ["node", "dist/server.js"]
