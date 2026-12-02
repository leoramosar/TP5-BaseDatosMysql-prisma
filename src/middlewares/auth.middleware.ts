import type { Request, Response, NextFunction } from 'express';
import jsonwebtoken from 'jsonwebtoken';
import 'dotenv/config';
import { prisma } from '../config/prisma.js';
import type { JwtUser } from '../types/express.js';

export const authMiddleware = async (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Token no proporcionado' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jsonwebtoken.verify(
      token,
      process.env.JWT_TOKEN_SECRET as string
    ) as JwtUser;

    // Rol/permisos siempre desde DB (si el ADMIN te aprobó, no hace falta re-login)
    const dbUser = await prisma.user.findUnique({
      where: { id: Number(decoded.id) },
      select: {
        id: true,
        email: true,
        rol: true,
        account_status: true,
        id_cliente: true,
        id_empleado: true,
        activo: true,
        empleados: { select: { alta_rrhh: true } }
      }
    });

    if (!dbUser || !dbUser.activo) {
      return res.status(401).json({ error: 'Usuario inválido o inactivo' });
    }

    if (dbUser.account_status === 'rejected' || dbUser.account_status === 'suspended') {
      return res.status(403).json({ error: 'Cuenta no habilitada' });
    }

    req.user = {
      id: dbUser.id,
      email: dbUser.email || decoded.email,
      rol: dbUser.rol,
      account_status: dbUser.account_status,
      id_cliente: dbUser.id_cliente,
      id_empleado: dbUser.id_empleado,
      alta_rrhh: dbUser.empleados?.alta_rrhh === true
    };

    next();
  } catch {
    return res.status(401).json({ error: 'Token inválido o expirado' });
  }
};
