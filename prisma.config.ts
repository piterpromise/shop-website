import { defineConfig } from "prisma/config";

export default defineConfig({
  earlyAccess: true,
  schema: "prisma/schema.prisma",
  datasources: {
    db: {
      provider: "postgresql",
      url: process.env.DATABASE_URL || "postgresql://postgres:postgres@localhost:5432/maison_soie_couture?schema=public",
    },
  },
});
