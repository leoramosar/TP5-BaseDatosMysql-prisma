import { prisma } from '../config/prisma.js';
import { registrarAuditoria } from '../helpers/auditoria.js';

const includeLocalidad = {
  localidad: { include: { pais: true } }
};

export const findAll = async () =>
  await prisma.companias_envios.findMany({ where: { activo: true }, include: includeLocalidad });

export const findById = async (id: number) =>
  await prisma.companias_envios.findFirst({ where: { id, activo: true }, include: includeLocalidad });

export const create = async (data: any, auditUser: any = {}) => {
  const created = await prisma.companias_envios.create({ data });
  await registrarAuditoria({ entidad: 'companias_envios', id_registro: created.id, accion: 'CREATE', ...auditUser, datos_despues: created });
  return created;
};

export const update = async (id: number, data: any, auditUser: any = {}) => {
  const antes = await findById(id);
  const updated = await prisma.companias_envios.update({ where: { id }, data });
  await registrarAuditoria({ entidad: 'companias_envios', id_registro: id, accion: 'UPDATE', ...auditUser, datos_antes: antes, datos_despues: updated });
  return updated;
};

export const remove = async (id: number, auditUser: any = {}) => {
  const antes = await findById(id);
  await prisma.companias_envios.update({ where: { id }, data: { activo: false } });
  await registrarAuditoria({ entidad: 'companias_envios', id_registro: id, accion: 'DELETE', ...auditUser, datos_antes: antes });
  return { mensaje: 'Compania eliminada (baja lógica)' };
};

export const enviosPorCompania = async () => {
  return await prisma.companias_envios.findMany({
    where: { activo: true },
    include: { _count: { select: { envios: true } } }
  });
};
