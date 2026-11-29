import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../generated/prisma/client.js';

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL as string
});

/**
 * Tipamos explícitamente como PrismaClient (sin el genérico de `omit`)
 * porque el language service a veces pierde los modelos (compras, etc.)
 * cuando infiere PrismaClient<never, { user: { password: true } }, ...>.
 */
export const prisma: PrismaClient = new PrismaClient({
  adapter,
  omit: {
    user: { password: true }
  }
}) as PrismaClient;
