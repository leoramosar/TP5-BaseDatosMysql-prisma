import { Router } from 'express';
import { body } from 'express-validator';
import * as ctrl from '../controllers/productos.controller.js';
import { validate } from '../middlewares/validate.js';
import { requireAdmin } from '../middlewares/roles.middleware.js';

const router = Router();

const reglasCaducidad = body().custom((_, { req }) => {
  const raw = req.body.caducidad;
  const caducidad = raw === true || raw === 'true';
  if (raw === false || raw === 'false') {
    req.body.caducidad = false;
    req.body.fecha_vencimiento = null;
    return true;
  }
  if (raw === true || raw === 'true') {
    req.body.caducidad = true;
    if (!req.body.fecha_vencimiento) {
      throw new Error('Si caducidad es si, fecha_vencimiento es obligatoria');
    }
    return true;
  }
  // si no envían caducidad, se infiere por fecha
  if (req.body.fecha_vencimiento) {
    req.body.caducidad = true;
  }
  return true;
});

// Ruta de agregación ANTES de /:id
router.get("/stock-por-categoria", ctrl.stockCategoria);
router.get("/", ctrl.getAll);
router.get("/:id", ctrl.getOne);

router.post(
  "/",
  requireAdmin,
  validate([
    body('nombre').notEmpty().withMessage('nombre es obligatorio'),
    body('precio').isFloat({ min: 0 }).withMessage('El precio no puede ser negativo'),
    body('stock').isInt({ min: 0 }).withMessage('El stock no puede ser negativo'),
    body('stock_minimo').optional().isInt({ min: 0 }).withMessage('stock_minimo no puede ser negativo'),
    body('tiene_serie').optional().isBoolean().withMessage('tiene_serie debe ser true o false'),
    body('caducidad').optional().isBoolean().withMessage('caducidad debe ser true o false'),
    body('fecha_vencimiento').optional({ nullable: true, checkFalsy: true }).isISO8601().withMessage('fecha_vencimiento inválida'),
    reglasCaducidad
  ]),
  ctrl.create
);

router.put(
  "/:id",
  requireAdmin,
  validate([
    body('nombre').optional().notEmpty().withMessage('nombre no puede estar vacío'),
    body('precio').optional().isFloat({ min: 0 }).withMessage('El precio no puede ser negativo'),
    body('stock').optional().isInt({ min: 0 }).withMessage('El stock no puede ser negativo'),
    body('stock_minimo').optional().isInt({ min: 0 }).withMessage('stock_minimo no puede ser negativo'),
    body('tiene_serie').optional().isBoolean().withMessage('tiene_serie debe ser true o false'),
    body('caducidad').optional().isBoolean().withMessage('caducidad debe ser true o false'),
    body('fecha_vencimiento').optional({ nullable: true, checkFalsy: true }).isISO8601().withMessage('fecha_vencimiento inválida'),
    reglasCaducidad
  ]),
  ctrl.update
);

router.delete("/:id", requireAdmin, ctrl.remove);

export default router;
