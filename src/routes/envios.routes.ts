import { Router } from 'express';
import { body } from 'express-validator';
import * as ctrl from '../controllers/envios.controller.js';
import { validate } from '../middlewares/validate.js';
import { envios_estado, tipo_envio } from '../../generated/prisma/enums.js';

const router = Router();

const fechaNoAnterior = body('fecha_envio')
  .optional({ nullable: true, checkFalsy: true })
  .isISO8601().withMessage('fecha_envio inválida')
  .custom((value) => {
    if (!value) return true;
    const f = new Date(String(value).length === 10 ? value + 'T00:00:00' : value);
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    if (f < hoy) {
      throw new Error('No se permiten fechas de envío anteriores a hoy');
    }
    return true;
  });

/** POST: si no mandan tipo, asume despacho y exige compañía. */
const reglasCreateTipo = body().custom((_, { req }) => {
  const tipo = req.body.tipo_envio || 'despacho';
  if (tipo === 'despacho' && (req.body.id_compania === undefined || req.body.id_compania === null || req.body.id_compania === '')) {
    throw new Error('Un despacho requiere id_compania');
  }
  if (tipo === 'retiro') {
    req.body.id_compania = null;
  }
  return true;
});

/**
 * PUT: no asumir despacho si no mandan tipo_envio (solo cambia estado/fecha/etc.).
 * Compañía obligatoria solo cuando el body pide explícitamente tipo despacho.
 */
const reglasUpdateTipo = body().custom((_, { req }) => {
  if (req.body.tipo_envio === 'despacho') {
    // undefined = conservar la del envío; null/'' = borrar → inválido
    if (req.body.id_compania === null || req.body.id_compania === '') {
      throw new Error('Un despacho requiere id_compania');
    }
  }
  if (req.body.tipo_envio === 'retiro') {
    req.body.id_compania = null;
  }
  return true;
});

router.get("/", ctrl.getAll);
router.get("/:id", ctrl.getOne);

router.post(
  "/",
  validate([
    fechaNoAnterior,
    body('tipo_envio').optional().isIn(Object.values(tipo_envio)).withMessage('tipo_envio inválido'),
    body('estado').optional().isIn(Object.values(envios_estado)).withMessage('Estado inválido'),
    body('id_compania').optional({ nullable: true }),
    body('id_sucursal').optional({ nullable: true }),
    reglasCreateTipo
  ]),
  ctrl.create
);

router.put(
  "/:id",
  validate([
    fechaNoAnterior,
    body('tipo_envio').optional().isIn(Object.values(tipo_envio)).withMessage('tipo_envio inválido'),
    body('estado').optional().isIn(Object.values(envios_estado)).withMessage('Estado inválido'),
    body('id_compania').optional({ nullable: true }),
    body('id_sucursal').optional({ nullable: true }),
    reglasUpdateTipo
  ]),
  ctrl.update
);

router.delete("/:id", ctrl.remove);

export default router;
