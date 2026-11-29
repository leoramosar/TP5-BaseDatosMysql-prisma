import { Request, Response, NextFunction } from 'express';
import * as model from '../models/productos.model.js';
import { toDateOrNull } from '../helpers/fechas.js';

export const getAll = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await model.findAll(req.query);
    res.json(data);
  } catch (err) { next(err); }
};

export const getOne = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await model.findById(Number(req.params.id));
    if (!data) return res.status(404).json({ error: "Producto no encontrado" });
    res.json(data);
  } catch (err) { next(err); }
};

function normalizarProducto(body: any) {
  const data = { ...body };
  if (data.tiene_serie === 'true') data.tiene_serie = true;
  if (data.tiene_serie === 'false') data.tiene_serie = false;
  if (data.caducidad === 'true') data.caducidad = true;
  if (data.caducidad === 'false') data.caducidad = false;

  if (data.caducidad === false) {
    data.fecha_vencimiento = null;
  } else if ('fecha_vencimiento' in data) {
    data.fecha_vencimiento = toDateOrNull(data.fecha_vencimiento);
  }
  return data;
}

export const create = async (req: Request, res: Response, next: NextFunction) => {
  try { res.status(201).json(await model.create(normalizarProducto(req.body))); } catch (err) { next(err); }
};

export const update = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ex = await model.findById(Number(req.params.id));
    if (!ex) return res.status(404).json({ error: "Producto no encontrado" });
    res.json(await model.update(Number(req.params.id), normalizarProducto(req.body)));
  } catch (err) { next(err); }
};

export const remove = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ex = await model.findById(Number(req.params.id));
    if (!ex) return res.status(404).json({ error: "Producto no encontrado" });
    await model.remove(Number(req.params.id));
    res.json({ mensaje: "Producto eliminado" });
  } catch (err) { next(err); }
};

export const stockCategoria = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await model.stockPorCategoria();
    res.json(data);
  } catch (err) { next(err); }
};