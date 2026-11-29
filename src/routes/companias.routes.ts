import { Router } from 'express';
import { body } from 'express-validator';
import * as ctrl from '../controllers/companias.controller.js';
import { validate } from '../middlewares/validate.js';

const router = Router();

router.get("/envios-por-compania", ctrl.envios);
router.get("/", ctrl.getAll);
router.get("/:id", ctrl.getOne);

router.post(
  "/",
  validate([
    body('costo_base').isFloat({ min: 0 }).withMessage('El costo base no puede ser negativo')
  ]),
  ctrl.create
);

router.put(
  "/:id",
  validate([
    body('costo_base').optional().isFloat({ min: 0 }).withMessage('El costo base no puede ser negativo')
  ]),
  ctrl.update
);

router.delete("/:id", ctrl.remove);

export default router;