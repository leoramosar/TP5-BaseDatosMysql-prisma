import { prisma } from '../config/prisma.js';
import type { Prisma } from '../../generated/prisma/client.js';

export const findAll = async (filtros: any = {}) => {
  const where: Prisma.auditoriaWhereInput = {};

  if (filtros.entidad) {
    where.entidad = String(filtros.entidad);
  }

  if (filtros.id_registro) {
    where.id_registro = Number(filtros.id_registro);
  }

  if (filtros.accion) {
    where.accion = String(filtros.accion);
  }

  const take = filtros.limit ? Number(filtros.limit) : 100;

  return await prisma.auditoria.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: Number.isFinite(take) && take > 0 ? Math.min(take, 500) : 100
  });
};
