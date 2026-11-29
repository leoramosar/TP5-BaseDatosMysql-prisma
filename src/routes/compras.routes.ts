import { Router } from 'express';
import { body } from 'express-validator';
import * as ctrl from '../controllers/compras.controller.js';
import { validate } from '../middlewares/validate.js';

const router = Router();

router.get('/', ctrl.getAll);
router.get('/:id', ctrl.getOne);

router.post(
  '/',
  validate([
    body('fecha').isISO8601().withMessage('fecha inválida'),
    body('id_proveedor').isInt({ min: 1 }).withMessage('id_proveedor es obligatorio')
  ]),
  ctrl.create
);

router.post(
  '/:id/detalle',
  validate([
    body('id_producto').isInt({ min: 1 }).withMessage('id_producto es obligatorio'),
    body('cantidad').isInt({ min: 1 }).withMessage('La cantidad debe ser mayor a 0'),
    body('precio_unitario').isFloat({ min: 0 }).withMessage('precio_unitario debe ser >= 0')
  ]),
  ctrl.addDetalle
);

router.post('/:id/recibir', ctrl.recibir);
router.delete('/:id', ctrl.remove);

export default router;
