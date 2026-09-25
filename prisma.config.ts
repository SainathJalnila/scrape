import { defineConfig } from "@prisma/config";
import "dotenv/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    seed: "tsx scripts/seed-all.ts",
  },
  datasource: {
    url: process.env.DATABASE_DIRECT_URL || process.env.DATABASE_URL,
  },
});