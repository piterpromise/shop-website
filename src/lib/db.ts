/**
 * =====================================================================
 * MAISON SOIE & COUTURE — DATABASE CONNECTION & PRISMA ORM
 * Architecture: Source de Vérité & Sécurité (PostgreSQL + Prisma)
 * =====================================================================
 * Garantit l'intégrité référentielle, la sécurité des transactions ACID,
 * et une indexation B-Tree optimisée pour les requêtes structurées.
 */

import { PrismaClient } from "@prisma/client";

declare global {
  // eslint-disable-next-line no-var
  var __prismaClient: PrismaClient | undefined;
}

function createPrismaClient(): PrismaClient {
  return new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });
}

export const db: PrismaClient = globalThis.__prismaClient || createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalThis.__prismaClient = db;
}
