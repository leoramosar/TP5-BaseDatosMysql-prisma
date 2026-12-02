import { Router } from 'express';
import * as ctrl from '../controllers/permisos.controller.js';
import { requireAdmin } from '../middlewares/roles.middleware.js';

const router = Router();

router.get('/', requireAdmin, ctrl.listar);

export default router;
