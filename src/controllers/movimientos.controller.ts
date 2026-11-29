import { Request, Response, NextFunction } from 'express';
import * as model from '../models/movimientos.model.js';

export const getAll = async (req: Request, res: Response, next: NextFunction) => {
  try { res.json(await model.findAll(req.query)); } catch (e) { next(e); }
};
