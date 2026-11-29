import { Request, Response, NextFunction } from 'express';
import * as model from '../models/localidades.model.js';
import { userFromReq } from '../helpers/auditoria.js';

export const getAll = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id_pais = req.query.id_pais ? Number(req.query.id_pais) : undefined;
    res.json(await model.findAll({ id_pais }));
  } catch (e) { next(e); }
};

export const getOne = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await model.findById(Number(req.params.id));
    if (!data) return res.status(404).json({ error: 'Localidad no encontrada' });
    res.json(data);
  } catch (e) { next(e); }
};

export const create = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = { nombre: req.body.nombre, id_pais: Number(req.body.id_pais) };
    res.status(201).json(await model.create(body, userFromReq(req)));
  } catch (e) { next(e); }
};

export const update = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ex = await model.findById(Number(req.params.id));
    if (!ex) return res.status(404).json({ error: 'Localidad no encontrada' });
    const data: any = {};
    if (req.body.nombre !== undefined) data.nombre = req.body.nombre;
    if (req.body.id_pais !== undefined) data.id_pais = Number(req.body.id_pais);
    res.json(await model.update(Number(req.params.id), data, userFromReq(req)));
  } catch (e) { next(e); }
};

export const remove = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ex = await model.findById(Number(req.params.id));
    if (!ex) return res.status(404).json({ error: 'Localidad no encontrada' });
    res.json(await model.remove(Number(req.params.id), userFromReq(req)));
  } catch (e) { next(e); }
};
