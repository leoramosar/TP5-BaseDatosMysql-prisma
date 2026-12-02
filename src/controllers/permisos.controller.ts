import type { Request, Response, NextFunction } from 'express';
import { prisma } from '../config/prisma.js';
import { seedPermisosSiFaltan } from '../helpers/permisos.js';

export const listar = async (_req: Request, res: Response, next: NextFunction) => {
  try {
    await seedPermisosSiFaltan();
    const data = await prisma.permisos.findMany({
      where: { activo: true },
      orderBy: { orden: 'asc' }
    });
    res.json(data);
  } catch (e) {
    next(e);
  }
};
