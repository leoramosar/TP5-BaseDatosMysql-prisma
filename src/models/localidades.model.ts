import { prisma } from '../config/prisma.js';
import { registrarAuditoria } from '../helpers/auditoria.js';

export const findAll = async (filtros: { id_pais?: number } = {}) => {
  const where: any = { activo: true };
  if (filtros.id_pais) where.id_pais = Number(filtros.id_pais);

  return await prisma.localidad.findMany({
    where,
    include: { pais: true },
    orderBy: { nombre: 'asc' }
  });
};

export const findById = async (id: number) => {
  return await prisma.localidad.findFirst({
    where: { id, activo: true },
    include: { pais: true }
  });
};

export const create = async (data: { nombre: string; id_pais: number }, auditUser: any = {}) => {
  const created = await prisma.localidad.create({ data, include: { pais: true } });
  await registrarAuditoria({ entidad: 'localidad', id_registro: created.id, accion: 'CREATE', ...auditUser, datos_despues: created });
  return created;
};

export const update = async (id: number, data: { nombre?: string; id_pais?: number }, auditUser: any = {}) => {
  const antes = await findById(id);
  const updated = await prisma.localidad.update({ where: { id }, data, include: { pais: true } });
  await registrarAuditoria({ entidad: 'localidad', id_registro: id, accion: 'UPDATE', ...auditUser, datos_antes: antes, datos_despues: updated });
  return updated;
};

export const remove = async (id: number, auditUser: any = {}) => {
  const antes = await findById(id);
  await prisma.localidad.update({ where: { id }, data: { activo: false } });
  await registrarAuditoria({ entidad: 'localidad', id_registro: id, accion: 'DELETE', ...auditUser, datos_antes: antes });
  return { mensaje: 'Localidad eliminada (baja lógica)' };
};
