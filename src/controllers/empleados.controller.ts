import { Request, Response, NextFunction } from 'express';
import * as model from '../models/empleados.model.js';
import { esAdmin } from '../helpers/autenticacion.js';

export const getAll = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(await model.findAll());
  } catch (e) {
    next(e);
  }
};

export const getNuevos = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(await model.findNuevos());
  } catch (e) {
    next(e);
  }
};

export const getOne = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await model.findById(Number(req.params.id));
    if (!data) return res.status(404).json({ error: 'Empleado no encontrado' });
    res.json(data);
  } catch (e) {
    next(e);
  }
};

export const create = async (req: Request, res: Response, next: NextFunction) => {
  try {
    // nombre/apellido/edad no se guardan en empleados (viven en users / se calculan)
    const { nombre, apellido, edad, ...rest } = req.body;
    res.status(201).json(await model.create(rest));
  } catch (e) {
    next(e);
  }
};

export const update = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ex = await model.findById(Number(req.params.id));
    if (!ex) return res.status(404).json({ error: 'Empleado no encontrado' });
    const { edad, ...rest } = req.body;
    res.json(await model.update(Number(req.params.id), rest));
  } catch (e) {
    next(e);
  }
};

export const remove = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ex = await model.findById(Number(req.params.id));
    if (!ex) return res.status(404).json({ error: 'Empleado no encontrado' });
    await model.remove(Number(req.params.id));
    res.json({ mensaje: 'Empleado eliminado' });
  } catch (e) {
    next(e);
  }
};

export const completarAlta = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!esAdmin(req.user?.rol)) {
      return res.status(403).json({ error: 'Solo ADMIN puede completar el alta RRHH' });
    }
    const { puesto, salario, fecha_ingreso, tipo_contrato, permisos } = req.body;
    if (!puesto || salario == null || !fecha_ingreso) {
      return res.status(400).json({ error: 'puesto, salario y fecha_ingreso son obligatorios' });
    }
    if (!Array.isArray(permisos) || !permisos.length) {
      return res.status(400).json({ error: 'Seleccioná al menos un módulo/permiso' });
    }
    const data = await model.completarAltaRrhh(Number(req.params.id), {
      puesto,
      salario: Number(salario),
      fecha_ingreso,
      tipo_contrato,
      permisos
    });
    res.json({ mensaje: 'Alta RRHH completada con permisos de módulos', empleado: data });
  } catch (e) {
    next(e);
  }
};

/** ADMIN actualiza módulos de un empleado ya dado de alta */
export const putPermisos = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!esAdmin(req.user?.rol)) {
      return res.status(403).json({ error: 'Solo ADMIN puede asignar permisos' });
    }
    const permisos = req.body.permisos;
    if (!Array.isArray(permisos) || !permisos.length) {
      return res.status(400).json({ error: 'Seleccioná al menos un módulo/permiso' });
    }
    const { asignarPermisosEmpleado } = await import('../helpers/permisos.js');
    const id = Number(req.params.id);
    const ex = await model.findById(id);
    if (!ex) return res.status(404).json({ error: 'Empleado no encontrado' });
    await asignarPermisosEmpleado(id, permisos);
    const data = await model.findById(id);
    res.json({ mensaje: 'Permisos actualizados', empleado: data });
  } catch (e) {
    next(e);
  }
};

export const getMiPerfil = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id_empleado = req.user?.id_empleado;
    if (!id_empleado) {
      return res.status(400).json({ error: 'Tu usuario no está vinculado a un empleado' });
    }
    const data = await model.miPerfil(Number(id_empleado));
    if (!data) return res.status(404).json({ error: 'Empleado no encontrado' });
    res.json(data);
  } catch (e) {
    next(e);
  }
};

export const putMiPerfil = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id_empleado = req.user?.id_empleado;
    if (!id_empleado) {
      return res.status(400).json({ error: 'Tu usuario no está vinculado a un empleado' });
    }
    const { nombre, apellido, fecha_nacimiento, id_localidad } = req.body;
    if (!nombre || !apellido || !fecha_nacimiento) {
      return res.status(400).json({
        error: 'nombre, apellido y fecha_nacimiento son obligatorios'
      });
    }
    const data = await model.completarPerfilPersonal(Number(id_empleado), {
      nombre,
      apellido,
      fecha_nacimiento,
      id_localidad
    });
    res.json({ mensaje: 'Datos personales guardados', empleado: data });
  } catch (e) {
    next(e);
  }
};

export const salarios = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(await model.salarioPorPuesto());
  } catch (e) {
    next(e);
  }
};
