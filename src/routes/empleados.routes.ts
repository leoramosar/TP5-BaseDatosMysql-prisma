import { Router } from 'express';
import { body } from 'express-validator';
import * as ctrl from '../controllers/empleados.controller.js';
import { validate } from '../middlewares/validate.js';
import { calcularEdad } from '../helpers/edad.js';

const router = Router();

const validarEdadMinima = body('fecha_nacimiento')
  .isISO8601().withMessage('fecha_nacimiento inválida')
  .custom((value) => {
    const edad = calcularEdad(value);
    if (edad < 18) {
      throw new Error('El empleado debe ser mayor de 18 años');
    }
    return true;
  });

router.get("/salarios-por-puesto", ctrl.salarios);
router.get("/", ctrl.getAll);
router.get("/:id", ctrl.getOne);

router.post(
  "/",
  validate([
    body('salario').isFloat({ min: 0 }).withMessage('El salario no puede ser negativo'),
    body('fecha_ingreso').isISO8601().toDate().withMessage('fecha_ingreso inválida'),
    validarEdadMinima,
    body('tipo_contrato').optional().isIn(['efectivo', 'contratado', 'temporal', 'pasante']).withMessage('tipo_contrato inválido')
  ]),
  ctrl.create
);

router.put(
  "/:id",
  validate([
    body('salario').optional().isFloat({ min: 0 }).withMessage('El salario no puede ser negativo'),
    body('fecha_ingreso').optional().isISO8601().toDate().withMessage('fecha_ingreso inválida'),
    body('fecha_nacimiento').optional().isISO8601().withMessage('fecha_nacimiento inválida').custom((value) => {
      if (value == null) return true;
      const edad = calcularEdad(value);
      if (edad < 18) throw new Error('El empleado debe ser mayor de 18 años');
      return true;
    }),
    body('tipo_contrato').optional().isIn(['efectivo', 'contratado', 'temporal', 'pasante']).withMessage('tipo_contrato inválido')
  ]),
  ctrl.update
);

router.delete("/:id", ctrl.remove);

export default router;