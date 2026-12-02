import { Router } from 'express';
import { body } from 'express-validator';
import * as ctrl from '../controllers/empleados.controller.js';
import { validate } from '../middlewares/validate.js';
import { calcularEdad } from '../helpers/edad.js';
import { requireAdmin } from '../middlewares/roles.middleware.js';

const router = Router();

const validarEdadMinima = body('fecha_nacimiento')
  .isISO8601()
  .withMessage('fecha_nacimiento inválida')
  .custom((value) => {
    const edad = calcularEdad(value);
    if (edad < 18) throw new Error('El empleado debe ser mayor de 18 años');
    return true;
  });

router.get('/mi-perfil', ctrl.getMiPerfil);
router.put(
  '/mi-perfil',
  validate([
    body('nombre').notEmpty().withMessage('nombre es obligatorio'),
    body('apellido').notEmpty().withMessage('apellido es obligatorio'),
    validarEdadMinima
  ]),
  ctrl.putMiPerfil
);

router.get('/salarios-por-puesto', requireAdmin, ctrl.salarios);
router.get('/nuevos', requireAdmin, ctrl.getNuevos);
router.get('/', requireAdmin, ctrl.getAll);
router.get('/:id', requireAdmin, ctrl.getOne);

router.post(
  '/:id/completar-alta',
  requireAdmin,
  validate([
    body('puesto').notEmpty().withMessage('puesto es obligatorio'),
    body('salario').isFloat({ min: 0 }).withMessage('El salario no puede ser negativo'),
    body('fecha_ingreso').isISO8601().withMessage('fecha_ingreso inválida'),
    body('tipo_contrato')
      .optional()
      .isIn(['efectivo', 'contratado', 'temporal', 'pasante']),
    body('permisos').isArray({ min: 1 }).withMessage('Seleccioná al menos un módulo')
  ]),
  ctrl.completarAlta
);

router.put(
  '/:id/permisos',
  requireAdmin,
  validate([body('permisos').isArray({ min: 1 }).withMessage('Seleccioná al menos un módulo')]),
  ctrl.putPermisos
);

router.post(
  '/',
  requireAdmin,
  validate([
    body('puesto').notEmpty().withMessage('puesto es obligatorio'),
    body('salario').isFloat({ min: 0 }).withMessage('El salario no puede ser negativo'),
    body('fecha_ingreso').isISO8601().toDate().withMessage('fecha_ingreso inválida'),
    body('fecha_nacimiento').optional({ nullable: true }).isISO8601(),
    body('tipo_contrato')
      .optional()
      .isIn(['efectivo', 'contratado', 'temporal', 'pasante'])
  ]),
  ctrl.create
);

router.put(
  '/:id',
  requireAdmin,
  validate([
    body('salario').optional().isFloat({ min: 0 }),
    body('fecha_ingreso').optional().isISO8601().toDate(),
    body('fecha_nacimiento')
      .optional()
      .isISO8601()
      .custom((value) => {
        if (value == null) return true;
        if (calcularEdad(value) < 18) throw new Error('El empleado debe ser mayor de 18 años');
        return true;
      }),
    body('tipo_contrato')
      .optional()
      .isIn(['efectivo', 'contratado', 'temporal', 'pasante'])
  ]),
  ctrl.update
);

router.delete('/:id', requireAdmin, ctrl.remove);

export default router;
