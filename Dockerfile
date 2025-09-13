FROM node:22.19.0-alpine3.22

WORKDIR /app

RUN npm install -g pnpm

COPY package.json pnpm-lock.yaml* ./

RUN pnpm install --frozen-lockfile

COPY . .

RUN pnpm build

RUN mkdir -p /app/data

EXPOSE 3000

VOLUME ["/app/data"]

CMD ["pnpm", "start"]