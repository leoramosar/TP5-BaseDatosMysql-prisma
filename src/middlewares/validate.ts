import { Request, Response, NextFunction } from 'express';
import { validationResult, ContextRunner } from 'express-validator';

export const validate = (validations: ContextRunner[]) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    // Ejecuta todas las validaciones
    for (const validation of validations) {
      const result = await validation.run(req);
      if (!result.isEmpty()) break; // Si una falla, corta
    }

    const errors = validationResult(req);
    if (errors.isEmpty()) {
      return next(); // Todo OK, pasa al controller
    }

    // Si hay errores, formatea el mensaje y lánzalo para el errorHandler
    const mensaje = errors.array().map(e => e.msg).join(', ');
    next(Object.assign(new Error(mensaje), { status: 400 }));
  };
};