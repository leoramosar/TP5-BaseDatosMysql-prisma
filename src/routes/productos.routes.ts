import { Router } from 'express';
import { body } from 'express-validator';
import * as ctrl from '../controllers/productos.controller.js';
import { validate } from '../middlewares/validate.js';

const router = Router();

// Ruta de agregación ANTES de /:id
router.get("/stock-por-categoria", ctrl.stockCategoria);
router.get("/", ctrl.getAll);
router.get("/:id", ctrl.getOne);

router.post(
  "/",
  validate([
    body('precio').isFloat({ min: 0 }).withMessage('El precio no puede ser negativo'),
    body('stock').isInt({ min: 0 }).withMessage('El stock no puede ser negativo'),
    body('tiene_serie').optional().isBoolean().withMessage('tiene_serie debe ser true o false'),
    body('fecha_vencimiento').optional({ nullable: true }).isISO8601().withMessage('fecha_vencimiento inválida')
  ]),
  ctrl.create
);

router.put(
  "/:id",
  validate([
    body('precio').optional().isFloat({ min: 0 }).withMessage('El precio no puede ser negativo'),
    body('stock').optional().isInt({ min: 0 }).withMessage('El stock no puede ser negativo'),
    body('tiene_serie').optional().isBoolean().withMessage('tiene_serie debe ser true o false'),
    body('fecha_vencimiento').optional({ nullable: true }).isISO8601().withMessage('fecha_vencimiento inválida')
  ]),
  ctrl.update
);

router.delete("/:id", ctrl.remove);

export default router;