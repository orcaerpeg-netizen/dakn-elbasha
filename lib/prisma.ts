import "dotenv/config";
import { PrismaClient } from "./generated/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

const globalForPrisma = global as unknown as { prisma?: PrismaClient; pool?: Pool };

function getPool(): Pool {
  if (!globalForPrisma.pool) {
    const rawUrl = (process.env.DATABASE_URL || "").trim();
    const isLocalDb =
      !rawUrl ||
      rawUrl.includes("localhost") ||
      rawUrl.includes("127.0.0.1") ||
      rawUrl.includes("sslmode=disable");

    globalForPrisma.pool = new Pool({
      connectionString:
        rawUrl || "postgresql://placeholder:placeholder@127.0.0.1:5432/dakn_elbasha",
      max: 15,
      connectionTimeoutMillis: 30000,
      ...(isLocalDb ? {} : { ssl: { rejectUnauthorized: false } }),
    });
  }
  return globalForPrisma.pool;
}

function createPrismaClient(): PrismaClient {
  const pool = getPool();
  const adapter = new PrismaPg(pool, { schema: "public" });
  return new PrismaClient({ adapter });
}

export const prisma = globalForPrisma.prisma || createPrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
