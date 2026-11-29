import { prisma } from '../config/prisma.js';

export const findAll = async (filtros: { id_pais?: number } = {}) => {
  const where: any = {};
  if (filtros.id_pais) where.id_pais = Number(filtros.id_pais);

  return await prisma.localidad.findMany({
    where,
    include: { pais: true },
    orderBy: { nombre: 'asc' }
  });
};

export const findById = async (id: number) => {
  return await prisma.localidad.findUnique({
    where: { id },
    include: { pais: true }
  });
};

export const create = async (data: { nombre: string; id_pais: number }) => {
  return await prisma.localidad.create({
    data,
    include: { pais: true }
  });
};

export const update = async (id: number, data: { nombre?: string; id_pais?: number }) => {
  return await prisma.localidad.update({
    where: { id },
    data,
    include: { pais: true }
  });
};

export const remove = async (id: number) => {
  return await prisma.localidad.delete({ where: { id } });
};
