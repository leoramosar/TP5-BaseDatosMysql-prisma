import { Request, Response, NextFunction } from 'express';
import * as model from '../models/companias.model.js';
import { userFromReq } from '../helpers/auditoria.js';

export const getAll = async (_req: Request, res: Response, next: NextFunction) => {
  try { res.json(await model.findAll()); } catch (e) { next(e); }
};

export const getOne = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await model.findById(Number(req.params.id));
    if (!data) return res.status(404).json({ error: 'Compañía no encontrada' });
    res.json(data);
  } catch (e) { next(e); }
};

export const create = async (req: Request, res: Response, next: NextFunction) => {
  try { res.status(201).json(await model.create(req.body, userFromReq(req))); } catch (e) { next(e); }
};

export const update = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ex = await model.findById(Number(req.params.id));
    if (!ex) return res.status(404).json({ error: 'Compañía no encontrada' });
    res.json(await model.update(Number(req.params.id), req.body, userFromReq(req)));
  } catch (e) { next(e); }
};

export const remove = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ex = await model.findById(Number(req.params.id));
    if (!ex) return res.status(404).json({ error: 'Compañía no encontrada' });
    res.json(await model.remove(Number(req.params.id), userFromReq(req)));
  } catch (e) { next(e); }
};

export const envios = async (_req: Request, res: Response, next: NextFunction) => {
  try { res.json(await model.enviosPorCompania()); } catch (e) { next(e); }
};
