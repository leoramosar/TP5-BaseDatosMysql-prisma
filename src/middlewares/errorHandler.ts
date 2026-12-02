import { Request, Response, NextFunction } from 'express';
import { Prisma } from '../../generated/prisma/client.js';

export const errorHandler = (err: any, req: Request, res: Response, next: NextFunction) => {
  console.error('Error:', err.message);

  // Respetar el status si viene en el error (ej: 400 de validaciones manuales)
  if (err.status && err.status >= 400 && err.status < 500) {
    return res.status(err.status).json({ error: err.message });
  }

  const msg = String(err.message || '');
  if (msg.includes('Check constraint') || msg.includes('CONSTRAINT')) {
    return res.status(400).json({ error: 'Dato inválido: restricción de la base de datos' });
  }

  // Fechas u otros args mal formados: 400, no tirar el servidor
  if (
    err instanceof Prisma.PrismaClientValidationError ||
    msg.includes('Invalid value for argument') ||
    msg.includes('Expected ISO-8601')
  ) {
    return res.status(400).json({ error: 'Dato inválido en la solicitud' });
  }

  // Errores conocidos de Prisma
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      const target = Array.isArray(err.meta?.target)
        ? err.meta.target.join(', ')
        : String(err.meta?.target || '');
      if (target.includes('id_pedido')) {
        return res.status(400).json({
          error:
            'Ese pedido ya tiene un envío. Para cambiar despacho ↔ retiro usá Editar en el listado, no crees otro.'
        });
      }
      return res.status(400).json({ error: 'Registro duplicado' + (target ? ` (${target})` : '') });
    }
    if (err.code === 'P2003') {
      return res.status(400).json({ error: 'Referencia inexistente' });
    }
    if (err.code === 'P2025') {
      return res.status(404).json({ error: 'Registro no encontrado' });
    }
  }

  // Error genérico
  res.status(500).json({ error: 'Error interno del servidor' });
};