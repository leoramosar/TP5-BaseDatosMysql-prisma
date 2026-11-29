import { Router } from 'express';
import { body } from 'express-validator';
import * as ctrl from '../controllers/paises.controller.js';
import { validate } from '../middlewares/validate.js';

const router = Router();

router.get('/', ctrl.getAll);
router.get('/:id', ctrl.getOne);

router.post(
  '/',
  validate([
    body('nombre').notEmpty().withMessage('nombre es obligatorio')
  ]),
  ctrl.create
);

router.put(
  '/:id',
  validate([
    body('nombre').optional().notEmpty().withMessage('nombre no puede estar vacío')
  ]),
  ctrl.update
);

router.delete('/:id', ctrl.remove);

export default router;
