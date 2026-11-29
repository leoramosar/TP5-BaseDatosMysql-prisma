import { prisma } from '../config/prisma.js';

export const findAll = async () => {
  return await prisma.pais.findMany({ orderBy: { nombre: 'asc' } });
};

export const findById = async (id: number) => {
  return await prisma.pais.findUnique({
    where: { id },
    include: { localidades: true }
  });
};

export const create = async (data: { nombre: string }) => {
  return await prisma.pais.create({ data });
};

export const update = async (id: number, data: { nombre?: string }) => {
  return await prisma.pais.update({ where: { id }, data });
};

export const remove = async (id: number) => {
  return await prisma.pais.delete({ where: { id } });
};
