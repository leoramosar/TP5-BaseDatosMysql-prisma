import { prisma } from '../config/prisma.js';
import { registrarAuditoria } from '../helpers/auditoria.js';

export const findAll = async () => {
  return await prisma.pais.findMany({ where: { activo: true }, orderBy: { nombre: 'asc' } });
};

export const findById = async (id: number) => {
  return await prisma.pais.findFirst({
    where: { id, activo: true },
    include: { localidades: { where: { activo: true } } }
  });
};

export const create = async (data: { nombre: string }, auditUser: any = {}) => {
  const created = await prisma.pais.create({ data });
  await registrarAuditoria({ entidad: 'pais', id_registro: created.id, accion: 'CREATE', ...auditUser, datos_despues: created });
  return created;
};

export const update = async (id: number, data: { nombre?: string }, auditUser: any = {}) => {
  const antes = await findById(id);
  const updated = await prisma.pais.update({ where: { id }, data });
  await registrarAuditoria({ entidad: 'pais', id_registro: id, accion: 'UPDATE', ...auditUser, datos_antes: antes, datos_despues: updated });
  return updated;
};

export const remove = async (id: number, auditUser: any = {}) => {
  const antes = await findById(id);
  await prisma.pais.update({ where: { id }, data: { activo: false } });
  await registrarAuditoria({ entidad: 'pais', id_registro: id, accion: 'DELETE', ...auditUser, datos_antes: antes });
  return { mensaje: 'Pais eliminado (baja lógica)' };
};
