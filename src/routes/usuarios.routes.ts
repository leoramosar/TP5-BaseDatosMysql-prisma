import { Router } from 'express';
import { body } from 'express-validator';
import usuariosController from '../controllers/usuarios.controller.js';
import { validate } from '../middlewares/validate.js';
import { authMiddleware } from '../middlewares/auth.middleware.js';
import { requireAdmin, requireStaff } from '../middlewares/roles.middleware.js';

const router = Router();

router.post(
  '/register',
  validate([
    body('nombre').notEmpty().withMessage('nombre es obligatorio'),
    body('apellido').notEmpty().withMessage('apellido es obligatorio'),
    body('email').isEmail().withMessage('email inválido'),
    body('password').isLength({ min: 6 }).withMessage('password mínimo 6 caracteres')
  ]),
  usuariosController.register
);

router.post('/login', usuariosController.login);

router.get('/me', authMiddleware, usuariosController.me);
router.put(
  '/mi-cliente',
  authMiddleware,
  validate([
    body('direccion').notEmpty().withMessage('direccion es obligatoria'),
    body('id_localidad').notEmpty().withMessage('id_localidad es obligatorio')
  ]),
  usuariosController.putMiCliente
);
router.get('/pending', authMiddleware, requireAdmin, usuariosController.getPending);
router.get('/', authMiddleware, requireStaff, usuariosController.getAll);

router.post('/:id/aprobar-cliente', authMiddleware, requireAdmin, usuariosController.aprobarCliente);
router.post('/:id/aprobar-empleado', authMiddleware, requireAdmin, usuariosController.aprobarEmpleado);
router.post('/:id/rechazar', authMiddleware, requireAdmin, usuariosController.rechazar);

router.get('/:id', authMiddleware, usuariosController.getOne);

export default router;
