import { Router } from 'express';
import { body } from 'express-validator';
import * as ctrl from '../controllers/localidades.controller.js';
import { validate } from '../middlewares/validate.js';

const router = Router();

router.get('/', ctrl.getAll);
router.get('/:id', ctrl.getOne);

router.post(
  '/',
  validate([
    body('nombre').notEmpty().withMessage('nombre es obligatorio'),
    body('id_pais').isInt({ min: 1 }).withMessage('id_pais es obligatorio')
  ]),
  ctrl.create
);

router.put(
  '/:id',
  validate([
    body('nombre').optional().notEmpty().withMessage('nombre no puede estar vacío'),
    body('id_pais').optional().isInt({ min: 1 }).withMessage('id_pais inválido')
  ]),
  ctrl.update
);

router.delete('/:id', ctrl.remove);

export default router;
