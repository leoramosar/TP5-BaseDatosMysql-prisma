import { Router } from 'express';
import { body } from 'express-validator';
import usuariosController from '../controllers/usuarios.controller.js';
import { validate } from '../middlewares/validate.js';
import { authMiddleware } from '../middlewares/auth.middleware.js';

const router = Router();

router.post(
  "/register",
  validate([
    body('nombre').notEmpty().withMessage('nombre, email y password son obligatorios'),
    body('email').notEmpty().withMessage('nombre, email y password son obligatorios'),
    body('password').notEmpty().withMessage('nombre, email y password son obligatorios')
  ]),
  usuariosController.register
);

router.post("/login", usuariosController.login);

// listar / ver usuarios (requiere token)
router.get("/", authMiddleware, usuariosController.getAll);
router.get("/:id", authMiddleware, usuariosController.getOne);

export default router;