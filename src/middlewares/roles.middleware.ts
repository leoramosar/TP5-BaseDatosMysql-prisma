import type { Request, Response, NextFunction } from 'express';
import { prisma } from '../config/prisma.js';
import { esStaff, esAdmin } from '../helpers/autenticacion.js';
import { permisosDeEmpleado } from '../helpers/permisos.js';

export const requireRoles = (...roles: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const rol = req.user?.rol;
    if (!rol || !roles.includes(rol)) {
      return res.status(403).json({ error: 'No tenés permiso para esta acción' });
    }
    next();
  };
};

export const requireAdmin = requireRoles('ADMIN');

export const requireStaff = (req: Request, res: Response, next: NextFunction) => {
  if (!esStaff(req.user?.rol)) {
    return res.status(403).json({ error: 'Solo personal interno (ADMIN / EMPLOYEE)' });
  }
  next();
};

async function syncAltaYPermisos(req: Request) {
  if (req.user?.rol !== 'EMPLOYEE' || !req.user.id_empleado) return [] as string[];
  const emp = await prisma.empleados.findUnique({
    where: { id: Number(req.user.id_empleado) },
    select: { alta_rrhh: true }
  });
  req.user.alta_rrhh = emp?.alta_rrhh === true;
  if (!req.user.alta_rrhh) return [];
  return await permisosDeEmpleado(Number(req.user.id_empleado));
}

/**
 * Permiso de módulo desde DB.
 * ADMIN: todo. CUSTOMER: solo productos/pedidos/envios si approved.
 * EMPLOYEE: solo si tiene el código en empleado_permisos.
 */
export const requirePermiso = (codigo: string) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const u = req.user;
      if (esAdmin(u?.rol)) return next();

      if (u?.rol === 'CUSTOMER' && u.account_status === 'approved') {
        // Cliente: catálogo, pedidos; envíos solo lectura (filtrado en controller)
        if (['productos', 'pedidos', 'envios'].includes(codigo)) return next();
        return res.status(403).json({ error: 'Sin permiso para este módulo' });
      }

      if (u?.rol === 'EMPLOYEE') {
        const permisos = await syncAltaYPermisos(req);
        if (!req.user?.alta_rrhh) {
          return res.status(403).json({
            error: 'El administrador aún no te asignó módulos/permisos.'
          });
        }
        if (permisos.includes(codigo)) return next();
        return res.status(403).json({ error: `Sin permiso para el módulo: ${codigo}` });
      }

      return res.status(403).json({ error: 'Sin permiso' });
    } catch (e) {
      next(e);
    }
  };
};

/** @deprecated usar requirePermiso — se mantiene por compat */
export const requireCustomerOrStaff = requirePermiso('pedidos');

export const requireStaffConPermisos = requirePermiso('clientes');
