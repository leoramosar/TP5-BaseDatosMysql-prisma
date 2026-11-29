import { prisma } from '../config/prisma.js';

const includeLocalidad = {
  localidad: { include: { pais: true } }
};

export const findAll = async () => {
  return await prisma.empleados.findMany({
    where: { activo: true },
    include: includeLocalidad
  });
};

export const findById = async (id: number) => {
  return await prisma.empleados.findUnique({
    where: { id },
    include: includeLocalidad
  });
};

export const create = async (data: any) => {
  return await prisma.empleados.create({ data });
};

export const update = async (id: number, data: any) => {
  return await prisma.empleados.update({ where: { id }, data });
};

export const remove = async (id: number) => {
  return await prisma.empleados.update({
    where: { id },
    data: { activo: false }
  });
};

// AGREGACIÓN: salario promedio por puesto
export const salarioPorPuesto = async () => {
  return await prisma.empleados.groupBy({
    by: ['puesto'],
    _avg: { salario: true },
    _max: { salario: true },
    _count: { id: true },
    where: { activo: true }
  });
};