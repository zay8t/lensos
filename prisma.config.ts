import { existsSync } from "node:fs";
import { defineConfig } from "prisma/config";

// The Prisma CLI only reads `.env`, while Next.js (and Neon's tooling) use `.env.local`.
// Load both, `.env.local` first, so the CLI and the app always use the same database.
// Variables already set in the shell are never overwritten.
for (const file of [".env.local", ".env"]) {
  if (existsSync(file)) process.loadEnvFile(file);
}

// Migrations need a direct connection. Neon's Vercel integration calls it DATABASE_URL_UNPOOLED.
// Without a pooler, it is the same as DATABASE_URL.
process.env.DIRECT_URL ||= process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
});
