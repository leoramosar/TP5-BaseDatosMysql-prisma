import { Request, Response, NextFunction } from 'express';
import * as model from '../models/pedidos.model.js';
import { userFromReq } from '../helpers/auditoria.js';
import { esStaff, esCustomerAprobado } from '../helpers/autenticacion.js';

function filtrosParaUsuario(req: Request) {
  const q: any = { ...req.query };
  if (!esStaff(req.user?.rol) && req.user?.id_cliente) {
    q.id_cliente = req.user.id_cliente;
  }
  return q;
}

export const getAll = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(await model.findAll(filtrosParaUsuario(req)));
  } catch (e) {
    next(e);
  }
};

export const getOne = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await model.findById(Number(req.params.id));
    if (!data) return res.status(404).json({ error: 'Pedido no encontrado' });
    if (!esStaff(req.user?.rol) && data.id_cliente !== req.user?.id_cliente) {
      return res.status(403).json({ error: 'No podés ver pedidos de otros clientes' });
    }
    res.json(data);
  } catch (e) {
    next(e);
  }
};

export const create = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = { ...req.body };

    if (esCustomerAprobado(req.user)) {
      body.id_cliente = req.user!.id_cliente;
      delete body.id_empleado; // lo asigna el backend
      body.estado = 'pendiente';
      body.fecha = body.fecha || new Date().toISOString().slice(0, 10);
      if (!Array.isArray(body.items) || !body.items.length) {
        return res.status(400).json({
          error: 'Armá el pedido con al menos un producto (items)'
        });
      }
    } else if (!esStaff(req.user?.rol)) {
      return res.status(403).json({
        error: 'Cuenta pendiente de aprobación. Un ADMIN debe aprobarte como CUSTOMER.'
      });
    }

    if (!body.id_cliente) {
      return res.status(400).json({ error: 'id_cliente es obligatorio' });
    }

    res.status(201).json(await model.create(body, userFromReq(req)));
  } catch (e) {
    next(e);
  }
};

export const update = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!esStaff(req.user?.rol)) {
      return res.status(403).json({ error: 'Solo personal interno puede modificar pedidos' });
    }
    res.json(await model.update(Number(req.params.id), req.body, userFromReq(req)));
  } catch (e) {
    next(e);
  }
};

export const remove = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!esStaff(req.user?.rol)) {
      return res.status(403).json({ error: 'Solo personal interno puede anular pedidos' });
    }
    res.json(await model.remove(Number(req.params.id), userFromReq(req)));
  } catch (e) {
    next(e);
  }
};

export const addDetalle = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const pedido = await model.findById(Number(req.params.id));
    if (!pedido) return res.status(404).json({ error: 'Pedido no encontrado' });

    if (esCustomerAprobado(req.user)) {
      if (pedido.id_cliente !== req.user!.id_cliente) {
        return res.status(403).json({ error: 'No podés modificar pedidos de otros' });
      }
    } else if (!esStaff(req.user?.rol)) {
      return res.status(403).json({ error: 'Sin permiso' });
    }

    res.status(201).json(await model.addDetalle(Number(req.params.id), req.body, userFromReq(req)));
  } catch (e) {
    next(e);
  }
};

export const totalMes = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!esStaff(req.user?.rol)) {
      return res.status(403).json({ error: 'Solo personal interno' });
    }
    res.json(await model.totalPorMes());
  } catch (e) {
    next(e);
  }
};

export const ivaMes = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!esStaff(req.user?.rol)) {
      return res.status(403).json({ error: 'Solo personal interno' });
    }
    res.json(await model.ivaPorMes());
  } catch (e) {
    next(e);
  }
};
