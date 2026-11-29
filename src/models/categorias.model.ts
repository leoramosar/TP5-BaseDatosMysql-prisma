import { prisma } from '../config/prisma.js';
import { registrarAuditoria } from '../helpers/auditoria.js';

export const findAll = async () => {
  return await prisma.categorias.findMany({ where: { activo: true } });
};

export const findById = async (id: number) => {
  return await prisma.categorias.findFirst({ where: { id, activo: true } });
};

export const create = async (data: any, auditUser: any = {}) => {
  const created = await prisma.categorias.create({ data });
  await registrarAuditoria({ entidad: 'categorias', id_registro: created.id, accion: 'CREATE', ...auditUser, datos_despues: created });
  return created;
};

export const update = async (id: number, data: any, auditUser: any = {}) => {
  const antes = await findById(id);
  const updated = await prisma.categorias.update({ where: { id }, data });
  await registrarAuditoria({ entidad: 'categorias', id_registro: id, accion: 'UPDATE', ...auditUser, datos_antes: antes, datos_despues: updated });
  return updated;
};

export const remove = async (id: number, auditUser: any = {}) => {
  const antes = await findById(id);
  await prisma.categorias.update({ where: { id }, data: { activo: false } });
  await registrarAuditoria({ entidad: 'categorias', id_registro: id, accion: 'DELETE', ...auditUser, datos_antes: antes });
  return { mensaje: 'Categoria eliminada (baja lógica)' };
};
