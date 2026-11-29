import { prisma } from '../config/prisma.js';
import { validarTransicionEstado } from '../helpers/enviosEstado.js';
import { toDateOrNull } from '../helpers/fechas.js';
import { registrarAuditoria } from '../helpers/auditoria.js';

const includeAll = {
  companias_envios: true,
  pedidos: true,
  localidad: { include: { pais: true } }
};

function normalizar(data: any) {
  const d = { ...data };
  if ('fecha_envio' in d) d.fecha_envio = toDateOrNull(d.fecha_envio);
  if (d.id_localidad === '' || d.id_localidad === undefined) d.id_localidad = d.id_localidad === undefined ? undefined : null;
  else if (d.id_localidad != null) d.id_localidad = Number(d.id_localidad);
  if (d.id_compania === '') d.id_compania = null;
  else if (d.id_compania != null) d.id_compania = Number(d.id_compania);
  if (d.id_pedido != null) d.id_pedido = Number(d.id_pedido);
  return d;
}

export const findAll = async () => {
  return await prisma.envios.findMany({
    where: { activo: true },
    include: includeAll,
    orderBy: { fecha_envio: 'desc' }
  });
};

export const findById = async (id: number) => {
  return await prisma.envios.findFirst({
    where: { id, activo: true },
    include: includeAll
  });
};

export const create = async (data: any, auditUser: any = {}) => {
  const body = normalizar(data);
  const pedido = await prisma.pedidos.findFirst({ where: { id: body.id_pedido, activo: true } });
  if (!pedido) throw Object.assign(new Error('Pedido no encontrado'), { status: 404 });
  if (['pendiente', 'cancelado'].includes(pedido.estado)) {
    throw Object.assign(new Error('Solo se puede enviar un pedido confirmado o facturado'), { status: 400 });
  }

  const created = await prisma.envios.create({ data: body });
  await registrarAuditoria({ entidad: 'envios', id_registro: created.id, accion: 'CREATE', ...auditUser, datos_despues: created });
  return created;
};

export const update = async (id: number, data: any, auditUser: any = {}) => {
  const ex = await findById(id);
  if (!ex) throw Object.assign(new Error('Envío no encontrado'), { status: 404 });
  validarTransicionEstado(ex.estado, data.estado);
  const updated = await prisma.envios.update({ where: { id }, data: normalizar(data) });
  await registrarAuditoria({
    entidad: 'envios',
    id_registro: id,
    accion: data.estado && data.estado !== ex.estado ? 'ESTADO' : 'UPDATE',
    ...auditUser,
    datos_antes: ex,
    datos_despues: updated
  });
  return updated;
};

export const remove = async (id: number, auditUser: any = {}) => {
  const ex = await findById(id);
  if (!ex) throw Object.assign(new Error('Envío no encontrado'), { status: 404 });
  if (['entregado', 'retirado'].includes(ex.estado)) {
    throw Object.assign(new Error('No se puede eliminar un envío finalizado (queda en historial)'), { status: 400 });
  }
  await prisma.envios.update({ where: { id }, data: { activo: false } });
  await registrarAuditoria({ entidad: 'envios', id_registro: id, accion: 'DELETE', ...auditUser, datos_antes: ex });
  return { mensaje: 'Envío eliminado (baja lógica)' };
};
