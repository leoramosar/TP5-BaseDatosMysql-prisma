import { prisma } from "../config/prisma.js";
import type { Request, Response } from 'express';
import bcrypt from 'bcrypt';
import { generartoken } from '../helpers/autenticacion.js'

class UsersController {
  constructor() { }

  async register(req: Request, res: Response) {
    try {
      const { nombre, email, password, rol } = req.body;

      const existeUsuario = await prisma.user.findUnique({
        where: {
          email
        }
      });

      if (existeUsuario) {
        return res.status(400).json({
          error: "El email ya se encuentra registrado"
        });
      }

      const passwordHash = await bcrypt.hash(password, 10);

      const usuario = await prisma.user.create({
        data: {
          nombre,
          email,
          password: passwordHash,
          rol: 'USER'
        },
      });

      return res.status(201).json({
        mensaje: "Usuario creado correctamente",
        usuario
      });

    } catch (err) {
      if (err instanceof Error) {
        return res.status(500).json({ error: err.message });
      }
      return res.status(500).json({ error: "Error interno del servidor" });

    }

  }

  async getAll(req: Request, res: Response) {
    try {
      const usuarios = await prisma.user.findMany({
        select: {
          id: true,
          nombre: true,
          email: true,
          rol: true,
          activo: true,
          createdAt: true,
          updatedAt: true
        },
        orderBy: { id: 'asc' }
      });
      return res.json(usuarios);
    } catch (err) {
      if (err instanceof Error) {
        return res.status(500).json({ error: err.message });
      }
      return res.status(500).json({ error: "Error interno del servidor" });
    }
  }

  async getOne(req: Request, res: Response) {
    try {
      const id = Number(req.params.id);
      const usuario = await prisma.user.findUnique({
        where: { id },
        select: {
          id: true,
          nombre: true,
          email: true,
          rol: true,
          activo: true,
          createdAt: true,
          updatedAt: true
        }
      });

      if (!usuario) {
        return res.status(404).json({ error: "Usuario no encontrado" });
      }

      return res.json(usuario);
    } catch (err) {
      if (err instanceof Error) {
        return res.status(500).json({ error: err.message });
      }
      return res.status(500).json({ error: "Error interno del servidor" });
    }
  }

  async login(req: Request, res: Response) {
    try {
      const { email, password } = req.body;

      const usuario = await prisma.user.findUnique({
        where: { email },
        select: {
          id: true,
          nombre: true,
          email: true,
          password: true,
          rol: true,
          activo: true
        }
      });

      if (!usuario) {
        return res.status(401).json({ error: "Credenciales inválidas" });
      }

      if (!usuario.activo) {
        return res.status(403).json({ error: "Usuario inactivo" });
      }

      const passwordValido = await bcrypt.compare(password, usuario.password!);

      if (!passwordValido) {
        return res.status(401).json({ error: "Credenciales inválidas" });
      }

      const token = generartoken(usuario.id, usuario.email!, usuario.rol);

      return res.status(200).json({
        mensaje: "Login exitoso",
        token,
        usuario: {
          id: usuario.id,
          nombre: usuario.nombre,
          email: usuario.email,
          rol: usuario.rol
        }
      });

    } catch (err) {
      if (err instanceof Error) {
        return res.status(500).json({ error: err.message });
      }
      return res.status(500).json({ error: "Error interno del servidor" });
    }
  }
}

export default new UsersController()