import { Request, Response, NextFunction } from 'express';
import * as model from '../models/envios.model.js';
import { userFromReq } from '../helpers/auditoria.js';
import { esStaff, esCustomerAprobado } from '../helpers/autenticacion.js';

export const getAll = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (esCustomerAprobado(req.user)) {
      // Cliente: solo envíos de sus pedidos (lectura)
      return res.json(await model.findAll({ id_cliente: Number(req.user!.id_cliente) }));
    }
    if (!esStaff(req.user?.rol)) {
      return res.status(403).json({ error: 'Sin permiso' });
    }
    res.json(await model.findAll());
  } catch (e) {
    next(e);
  }
};

export const getOne = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await model.findById(Number(req.params.id));
    if (!data) return res.status(404).json({ error: 'Envío no encontrado' });
    if (esCustomerAprobado(req.user)) {
      if (data.pedidos?.id_cliente !== req.user!.id_cliente) {
        return res.status(403).json({ error: 'No podés ver envíos de otros' });
      }
    } else if (!esStaff(req.user?.rol)) {
      return res.status(403).json({ error: 'Sin permiso' });
    }
    res.json(data);
  } catch (e) {
    next(e);
  }
};

export const create = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!esStaff(req.user?.rol)) {
      return res.status(403).json({ error: 'Solo personal interno gestiona envíos' });
    }
    res.status(201).json(await model.create(req.body, userFromReq(req)));
  } catch (e) {
    next(e);
  }
};

export const update = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!esStaff(req.user?.rol)) {
      return res.status(403).json({ error: 'Solo personal interno gestiona envíos' });
    }
    res.json(await model.update(Number(req.params.id), req.body, userFromReq(req)));
  } catch (e) {
    next(e);
  }
};

export const remove = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!esStaff(req.user?.rol)) {
      return res.status(403).json({ error: 'Solo personal interno gestiona envíos' });
    }
    res.json(await model.remove(Number(req.params.id), userFromReq(req)));
  } catch (e) {
    next(e);
  }
};
