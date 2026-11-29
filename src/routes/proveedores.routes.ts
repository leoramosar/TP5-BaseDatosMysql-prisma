import { Router } from 'express';
import { body } from 'express-validator';
import * as ctrl from '../controllers/proveedores.controller.js';
import { validate } from '../middlewares/validate.js';
import { esCuitValido, esEmailValido } from '../helpers/validadores.js';

const router = Router();

router.get('/', ctrl.getAll);
router.get('/:id', ctrl.getOne);

router.post(
  '/',
  validate([
    body('nombre').notEmpty().withMessage('nombre es obligatorio'),
    body('cuit').notEmpty().withMessage('cuit es obligatorio').custom((v) => {
      if (!esCuitValido(v)) throw new Error('cuit inválido');
      return true;
    }),
    body('email').optional({ nullable: true, checkFalsy: true }).custom((v) => {
      if (!esEmailValido(v)) throw new Error('email inválido');
      return true;
    })
  ]),
  ctrl.create
);

router.put(
  '/:id',
  validate([
    body('nombre').optional().notEmpty().withMessage('nombre no puede estar vacío'),
    body('cuit').optional().custom((v) => {
      if (!esCuitValido(v)) throw new Error('cuit inválido');
      return true;
    }),
    body('email').optional({ nullable: true, checkFalsy: true }).custom((v) => {
      if (!esEmailValido(v)) throw new Error('email inválido');
      return true;
    })
  ]),
  ctrl.update
);

router.delete('/:id', ctrl.remove);

export default router;
