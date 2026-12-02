import { prisma } from '../config/prisma.js';
import { calcularEdad } from '../helpers/edad.js';
import { mapEmpleado, mapEmpleados } from '../helpers/persona.js';

const includeLocalidad = {
  localidad: { include: { pais: true } }
};

const includeUser = {
  user: {
    select: {
      id: true,
      email: true,
      rol: true,
      account_status: true,
      nombre: true,
      apellido: true
    }
  }
};

const includePermisos = {
  empleado_permisos: {
    include: {
      permisos: { select: { id: true, codigo: true, nombre: true, ruta_menu: true } }
    }
  }
};

const includeAll = { ...includeLocalidad, ...includeUser, ...includePermisos };

export const findAll = async () => {
  const rows = await prisma.empleados.findMany({
    where: { activo: true },
    include: includeAll
  });
  return mapEmpleados(rows);
};

/** Empleados aprobados pero sin alta RRHH del ADMIN */
export const findNuevos = async () => {
  const rows = await prisma.empleados.findMany({
    where: { activo: true, alta_rrhh: false },
    include: includeAll,
    orderBy: { id: 'desc' }
  });
  return mapEmpleados(rows);
};

export const findById = async (id: number) => {
  const row = await prisma.empleados.findUnique({
    where: { id },
    include: includeAll
  });
  return mapEmpleado(row);
};

export const create = async (data: any) => {
  const { nombre, apellido, edad, email, user, ...rest } = data;
  const created = await prisma.empleados.create({
    data: {
      ...rest,
      alta_rrhh: data.alta_rrhh ?? true,
      perfil_completo: data.perfil_completo ?? true
    },
    include: includeAll
  });
  return mapEmpleado(created);
};

export const update = async (id: number, data: any) => {
  const { nombre, apellido, edad, email, user, ...rest } = data;
  // Si mandan nombre/apellido, actualizar el user vinculado
  const emp = await prisma.empleados.findUnique({
    where: { id },
    include: { user: true }
  });
  if (!emp) throw Object.assign(new Error('Empleado no encontrado'), { status: 404 });

  await prisma.$transaction(async (tx) => {
    if (emp.user && (nombre != null || apellido != null)) {
      await tx.user.update({
        where: { id: emp.user.id },
        data: {
          ...(nombre != null ? { nombre: String(nombre).trim() } : {}),
          ...(apellido != null ? { apellido: String(apellido).trim() } : {})
        }
      });
    }
    await tx.empleados.update({ where: { id }, data: rest });
  });

  return await findById(id);
};

export const remove = async (id: number) => {
  return await prisma.empleados.update({
    where: { id },
    data: { activo: false }
  });
};

/** ADMIN completa contrato / salario / puesto + permisos de módulos */
export const completarAltaRrhh = async (
  id: number,
  data: {
    puesto: string;
    salario: number;
    fecha_ingreso: Date | string;
    tipo_contrato?: string;
    permisos?: string[];
  }
) => {
  const { asignarPermisosEmpleado } = await import('../helpers/permisos.js');

  const emp = await prisma.empleados.findUnique({
    where: { id },
    include: { user: true }
  });
  if (!emp || !emp.activo) {
    throw Object.assign(new Error('Empleado no encontrado'), { status: 404 });
  }

  const codigos = data.permisos || [];
  if (!codigos.length) {
    throw Object.assign(
      new Error('Debés asignar al menos un permiso/módulo al empleado'),
      { status: 400 }
    );
  }

  const updated = await prisma.$transaction(async (tx) => {
    await asignarPermisosEmpleado(id, codigos, tx);

    return await tx.empleados.update({
      where: { id },
      data: {
        puesto: data.puesto,
        salario: data.salario,
        fecha_ingreso: new Date(data.fecha_ingreso),
        tipo_contrato: (data.tipo_contrato as any) || emp.tipo_contrato,
        alta_rrhh: true
      },
      include: includeAll
    });
  });

  return mapEmpleado(updated);
};

export const miPerfil = async (id_empleado: number) => {
  return await findById(id_empleado);
};

/**
 * Empleado corrige nombre/apellido en users + nacimiento/localidad en empleados.
 */
export const completarPerfilPersonal = async (
  id_empleado: number,
  data: {
    nombre: string;
    apellido: string;
    fecha_nacimiento: Date | string;
    id_localidad?: number | null;
  }
) => {
  const edad = calcularEdad(data.fecha_nacimiento);
  if (edad < 18) {
    throw Object.assign(new Error('Debés ser mayor de 18 años'), { status: 400 });
  }

  const emp = await prisma.empleados.findUnique({
    where: { id: id_empleado },
    include: { user: true }
  });
  if (!emp) {
    throw Object.assign(new Error('Empleado no encontrado'), { status: 404 });
  }

  const nombre = String(data.nombre || '').trim();
  const apellido = String(data.apellido || '').trim();
  if (!nombre || !apellido) {
    throw Object.assign(new Error('nombre y apellido son obligatorios'), { status: 400 });
  }

  const updated = await prisma.$transaction(async (tx) => {
    if (emp.user) {
      await tx.user.update({
        where: { id: emp.user.id },
        data: { nombre, apellido }
      });
    }

    return await tx.empleados.update({
      where: { id: id_empleado },
      data: {
        fecha_nacimiento: new Date(data.fecha_nacimiento),
        id_localidad: data.id_localidad != null ? Number(data.id_localidad) : null,
        perfil_completo: true
      },
      include: includeAll
    });
  });

  return mapEmpleado(updated);
};

export const salarioPorPuesto = async () => {
  return await prisma.empleados.groupBy({
    by: ['puesto'],
    _avg: { salario: true },
    _max: { salario: true },
    _count: { id: true },
    where: { activo: true }
  });
};
