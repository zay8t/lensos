import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  lensosPrisma: PrismaClient | undefined;
};

/**
 * Shared PrismaClient singleton (prevents connection pool exhaustion during Next.js HMR).
 */
export const prisma =
  globalForPrisma.lensosPrisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.lensosPrisma = prisma;
}

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim().length > 0);
}
