import 'dotenv/config';
import { defineConfig } from 'prisma/config';

// Fallback apenas para comandos offline (ex.: prisma generate no build);
// comandos que conectam ao banco exigem DATABASE_URL real.
const DATABASE_URL =
  process.env.DATABASE_URL ?? 'postgresql://placeholder:placeholder@localhost:5432/placeholder';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: DATABASE_URL,
  },
});
