import { Request, Response, NextFunction } from 'express';
import * as model from '../models/envios.model.js';
import { toDateOrNull } from '../helpers/fechas.js';
import { validarTransicionEstado } from '../helpers/enviosEstado.js';

function normalizarEnvio(body: any) {
  const data = { ...body };

  if ('fecha_envio' in data) {
    data.fecha_envio = toDateOrNull(data.fecha_envio);
  }
  if (data.id_localidad === '' || data.id_localidad === undefined) {
    data.id_localidad = null;
  } else if (data.id_localidad != null) {
    data.id_localidad = Number(data.id_localidad);
  }
  if (data.id_compania === '' || data.id_compania === undefined) {
    // leave as-is if not sent; for retiro routes set null
  } else if (data.id_compania === null) {
    data.id_compania = null;
  } else {
    data.id_compania = Number(data.id_compania);
  }
  if (data.id_pedido != null) data.id_pedido = Number(data.id_pedido);

  return data;
}

export const getAll = async (req: Request, res: Response, next: NextFunction) => {
  try { res.json(await model.findAll()); } catch (e) { next(e); }
};

export const getOne = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await model.findById(Number(req.params.id));
    if (!data) return res.status(404).json({ error: 'Envío no encontrado' });
    res.json(data);
  } catch (e) { next(e); }
};

export const create = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.status(201).json(await model.create(normalizarEnvio(req.body)));
  } catch (e) { next(e); }
};

export const update = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ex = await model.findById(Number(req.params.id));
    if (!ex) return res.status(404).json({ error: 'Envío no encontrado' });

    validarTransicionEstado(ex.estado, req.body.estado);

    res.json(await model.update(Number(req.params.id), normalizarEnvio(req.body)));
  } catch (e) { next(e); }
};

export const remove = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ex = await model.findById(Number(req.params.id));
    if (!ex) return res.status(404).json({ error: 'Envío no encontrado' });
    await model.remove(Number(req.params.id));
    res.json({ mensaje: 'Envío eliminado' });
  } catch (e) { next(e); }
};
