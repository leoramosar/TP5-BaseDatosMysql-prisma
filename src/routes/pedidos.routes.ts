import { Router } from 'express';
import { body } from 'express-validator';
import * as ctrl from '../controllers/pedidos.controller.js';
import { validate } from '../middlewares/validate.js';
import { pedidos_estado } from '../../generated/prisma/enums.js';

const router = Router();

router.get("/total-por-mes", ctrl.totalMes);
router.get("/iva-por-mes", ctrl.ivaMes);
router.get("/", ctrl.getAll);
router.get("/:id", ctrl.getOne);

router.post(
  "/",
  validate([
    body('fecha').optional().isISO8601().withMessage('fecha inválida'),
    body('fecha_factura').optional().isISO8601().toDate().withMessage('fecha_factura inválida'),
    body('estado').optional().isIn(Object.values(pedidos_estado)).withMessage('Estado inválido'),
    body('items').optional().isArray().withMessage('items debe ser un array'),
    body('items.*.id_producto').optional().isInt({ min: 1 }),
    body('items.*.cantidad').optional().isInt({ min: 1 })
  ]),
  ctrl.create
);

router.put(
  "/:id",
  validate([
    body('fecha').optional().isISO8601().toDate().withMessage('fecha inválida'),
    body('fecha_factura').optional().isISO8601().toDate().withMessage('fecha_factura inválida'),
    body('estado').optional().isIn(Object.values(pedidos_estado)).withMessage('Estado inválido')
  ]),
  ctrl.update
);

router.delete("/:id", ctrl.remove);

router.post(
  "/:id/detalle",
  validate([
    body('id_producto').notEmpty().withMessage('id_producto es obligatorio'),
    body('cantidad').isInt({ min: 1 }).withMessage('La cantidad debe ser mayor a 0'),
    body('precio_unitario').isFloat({ min: 0 }).withMessage('precio_unitario debe ser >= 0')
  ]),
  ctrl.addDetalle
);

export default router;