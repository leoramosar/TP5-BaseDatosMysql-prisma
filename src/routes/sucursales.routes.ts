import { Router } from 'express';
import { body } from 'express-validator';
import * as ctrl from '../controllers/sucursales.controller.js';
import { validate } from '../middlewares/validate.js';
import { requirePermiso } from '../middlewares/roles.middleware.js';

const router = Router();

// Lectura: personal interno (también quien arma envíos/retiro)
router.get('/principal', ctrl.getPrincipal);
router.get('/', ctrl.getAll);
router.get('/:id', ctrl.getOne);

// Alta/edición: permiso de módulo Sucursales (ADMIN siempre)
router.post(
  '/',
  requirePermiso('sucursales'),
  validate([
    body('nombre').notEmpty().withMessage('nombre es obligatorio'),
    body('direccion').notEmpty().withMessage('direccion es obligatoria'),
    body('id_localidad').notEmpty().withMessage('id_localidad es obligatorio')
  ]),
  ctrl.create
);

router.put(
  '/:id',
  requirePermiso('sucursales'),
  validate([
    body('nombre').optional().notEmpty(),
    body('direccion').optional().notEmpty(),
    body('id_localidad').optional().notEmpty()
  ]),
  ctrl.update
);

router.post('/:id/reactivar', requirePermiso('sucursales'), ctrl.reactivar);
router.delete('/:id', requirePermiso('sucursales'), ctrl.remove);

export default router;
