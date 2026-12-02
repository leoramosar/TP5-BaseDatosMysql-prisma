import { prisma } from '../config/prisma.js';
import { mapCliente, mapClientes, nombreDisplayCliente } from '../helpers/persona.js';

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

/** Acepta `razon_social` o legado `nombre` → razon_social ('' = persona) */
function normalizarBody(data: any) {
  const { approval_status, nombre, ...rest } = data || {};
  const out: any = { ...rest };
  if (data.razon_social !== undefined) {
    out.razon_social = data.razon_social ? String(data.razon_social).trim() : '';
  } else if (nombre !== undefined) {
    out.razon_social = nombre ? String(nombre).trim() : '';
  }
  delete out.nombre;
  return { approval_status, data: out };
}

export const findAll = async (filtros: any = {}) => {
  const where: any = { activo: true };
  if (filtros.approval_status) where.approval_status = String(filtros.approval_status);
  const rows = await prisma.clientes.findMany({
    where,
    include: {
      ...includeLocalidad,
      ...includeUser
    }
  });
  return mapClientes(rows);
};

export const findById = async (id: number) => {
  const row = await prisma.clientes.findUnique({
    where: { id },
    include: { ...includeLocalidad, ...includeUser }
  });
  return mapCliente(row);
};

export const create = async (data: any) => {
  const { approval_status, data: body } = normalizarBody(data);
  const created = await prisma.clientes.create({
    data: {
      ...body,
      approval_status: approval_status || 'approved'
    },
    include: { ...includeLocalidad, ...includeUser }
  });
  return mapCliente(created);
};

export const update = async (id: number, data: any) => {
  const { data: body } = normalizarBody(data);
  const updated = await prisma.clientes.update({
    where: { id },
    data: body,
    include: { ...includeLocalidad, ...includeUser }
  });
  return mapCliente(updated);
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
      razon_social: true,
      user: { select: { nombre: true, apellido: true } },
      pedidos: {
        where: { numero_factura: { not: null } },
        select: { total: true }
      }
    }
  });

  return clientes.map((c) => ({
    id: c.id,
    nombre: nombreDisplayCliente(c),
    razon_social: c.razon_social,
    totalFacturado: c.pedidos.reduce((acc, p) => {
      return acc + (p.total ? Number(p.total) : 0);
    }, 0)
  }));
};
