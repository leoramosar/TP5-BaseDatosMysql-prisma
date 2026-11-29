import { prisma } from '../config/prisma.js';

const includeLocalidad = {
  localidad: { include: { pais: true } }
};

export const findAll = async () => {
  return await prisma.clientes.findMany({
    where: { activo: true },
    include: includeLocalidad
  });
};

export const findById = async (id: number) => {
  return await prisma.clientes.findUnique({
    where: { id },
    include: includeLocalidad
  });
};

export const create = async (data: any) => {
  return await prisma.clientes.create({ data });
};

export const update = async (id: number, data: any) => {
  return await prisma.clientes.update({ where: { id }, data });
};

export const remove = async (id: number) => {
  return await prisma.clientes.update({
    where: { id },
    data: { activo: false }
  });
};

// AGREGACIÓN: total facturado por cliente
export const totalPorCliente = async () => {
  const clientes = await prisma.clientes.findMany({
    where: { activo: true },
    select: {
      id: true,
      nombre: true,
      pedidos: {
        where: { numero_factura: { not: null } },
        select: { total: true }
      }
    }
  });

  return clientes.map((c) => ({
    id: c.id,
    nombre: c.nombre,
    totalFacturado: c.pedidos.reduce((acc, p) => {
      return acc + (p.total ? Number(p.total) : 0);
    }, 0)
  }));
};