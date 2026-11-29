import { Request, Response, NextFunction } from 'express';
import * as model from '../models/pedidos.model.js';
import { userFromReq } from '../helpers/auditoria.js';

export const getAll = async (req: Request, res: Response, next: NextFunction) => {
  try { res.json(await model.findAll(req.query)); } catch (e) { next(e); }
};

export const getOne = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await model.findById(Number(req.params.id));
    if (!data) return res.status(404).json({ error: 'Pedido no encontrado' });
    res.json(data);
  } catch (e) { next(e); }
};

export const create = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.status(201).json(await model.create(req.body, userFromReq(req)));
  } catch (e) { next(e); }
};

export const update = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(await model.update(Number(req.params.id), req.body, userFromReq(req)));
  } catch (e) { next(e); }
};

export const remove = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(await model.remove(Number(req.params.id), userFromReq(req)));
  } catch (e) { next(e); }
};

export const addDetalle = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.status(201).json(await model.addDetalle(Number(req.params.id), req.body, userFromReq(req)));
  } catch (e) { next(e); }
};

export const totalMes = async (req: Request, res: Response, next: NextFunction) => {
  try { res.json(await model.totalPorMes()); } catch (e) { next(e); }
};

export const ivaMes = async (req: Request, res: Response, next: NextFunction) => {
  try { res.json(await model.ivaPorMes()); } catch (e) { next(e); }
};
