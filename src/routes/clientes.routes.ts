import { Router } from 'express';
import { body } from 'express-validator';
import * as ctrl from '../controllers/clientes.controller.js';
import { validate } from '../middlewares/validate.js';
import { esCuitValido, esEmailValido } from '../helpers/validadores.js';

const router = Router();

const reglasCliente = [
  body('nombre').notEmpty().withMessage('nombre es obligatorio'),
  body('cuit').optional({ nullable: true, checkFalsy: true }).custom((v) => {
    if (!esCuitValido(v)) throw new Error('cuit inválido');
    return true;
  }),
  body('email').optional({ nullable: true, checkFalsy: true }).custom((v) => {
    if (!esEmailValido(v)) throw new Error('email inválido');
    return true;
  })
];

router.get('/total-por-cliente', ctrl.totalCliente);
router.get('/', ctrl.getAll);
router.get('/:id', ctrl.getOne);
router.post('/', validate(reglasCliente), ctrl.create);
router.put(
  '/:id',
  validate([
    body('nombre').optional().notEmpty().withMessage('nombre no puede estar vacío'),
    body('cuit').optional({ nullable: true, checkFalsy: true }).custom((v) => {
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
