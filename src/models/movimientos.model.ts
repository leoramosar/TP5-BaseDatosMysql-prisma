import { prisma } from '../config/prisma.js';
import { movimiento_stock_tipo } from '../../generated/prisma/enums.js';
import type { Prisma } from '../../generated/prisma/client.js';

export const findAll = async (filtros: any = {}) => {
  const where: Prisma.movimientos_stockWhereInput = {};

  if (filtros.id_producto) {
    where.id_producto = Number(filtros.id_producto);
  }

  if (filtros.tipo) {
    const tiposValidos = Object.values(movimiento_stock_tipo);
    if (!tiposValidos.includes(filtros.tipo)) {
      throw Object.assign(new Error('tipo de movimiento inválido'), { status: 400 });
    }
    where.tipo = filtros.tipo as movimiento_stock_tipo;
  }

  return await prisma.movimientos_stock.findMany({
    where,
    include: {
      productos: { select: { id: true, nombre: true } }
    },
    orderBy: { createdAt: 'desc' },
    take: filtros.limit ? Number(filtros.limit) : 100
  });
};
