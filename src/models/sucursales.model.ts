import { prisma } from '../config/prisma.js';
import { registrarAuditoria } from '../helpers/auditoria.js';

const includeLocalidad = {
  localidad: { include: { pais: true } }
};

export const findAll = async () =>
  await prisma.sucursales.findMany({
    where: { activo: true },
    include: includeLocalidad,
    orderBy: [{ es_principal: 'desc' }, { nombre: 'asc' }]
  });

export const findById = async (id: number) =>
  await prisma.sucursales.findFirst({
    where: { id, activo: true },
    include: includeLocalidad
  });

export const findPrincipal = async () =>
  await prisma.sucursales.findFirst({
    where: { activo: true, es_principal: true },
    include: includeLocalidad
  });

async function asegurarUnaPrincipal(tx: any, idMarcada: number, quierePrincipal: boolean) {
  if (!quierePrincipal) {
    const otra = await tx.sucursales.findFirst({
      where: { activo: true, es_principal: true, NOT: { id: idMarcada } }
    });
    if (!otra) {
      // Si nadie queda principal, esta pasa a serlo
      await tx.sucursales.update({
        where: { id: idMarcada },
        data: { es_principal: true }
      });
    }
    return;
  }
  await tx.sucursales.updateMany({
    where: { id: { not: idMarcada }, es_principal: true },
    data: { es_principal: false }
  });
}

export const create = async (data: any, auditUser: any = {}) => {
  const es_principal = data.es_principal === true || data.es_principal === 'true';
  const created = await prisma.$transaction(async (tx) => {
    const row = await tx.sucursales.create({
      data: {
        nombre: String(data.nombre).trim(),
        direccion: String(data.direccion).trim(),
        telefono: data.telefono ? String(data.telefono).trim() : null,
        email: data.email ? String(data.email).trim() : null,
        horario: data.horario ? String(data.horario).trim() : null,
        id_localidad: Number(data.id_localidad),
        es_principal
      },
      include: includeLocalidad
    });
    await asegurarUnaPrincipal(tx, row.id, es_principal);
    return await tx.sucursales.findUnique({
      where: { id: row.id },
      include: includeLocalidad
    });
  });

  await registrarAuditoria({
    entidad: 'sucursales',
    id_registro: created!.id,
    accion: 'CREATE',
    ...auditUser,
    datos_despues: created
  });
  return created;
};

export const update = async (id: number, data: any, auditUser: any = {}) => {
  const antes = await findById(id);
  if (!antes) throw Object.assign(new Error('Sucursal no encontrada'), { status: 404 });

  const patch: any = {};
  if (data.nombre != null) patch.nombre = String(data.nombre).trim();
  if (data.direccion != null) patch.direccion = String(data.direccion).trim();
  if (data.telefono !== undefined) patch.telefono = data.telefono ? String(data.telefono).trim() : null;
  if (data.email !== undefined) patch.email = data.email ? String(data.email).trim() : null;
  if (data.horario !== undefined) patch.horario = data.horario ? String(data.horario).trim() : null;
  if (data.id_localidad != null) patch.id_localidad = Number(data.id_localidad);
  const marcaPrincipal =
    data.es_principal === true ||
    data.es_principal === 'true' ||
    data.es_principal === false ||
    data.es_principal === 'false';
  if (marcaPrincipal) {
    patch.es_principal = data.es_principal === true || data.es_principal === 'true';
  }

  const updated = await prisma.$transaction(async (tx) => {
    await tx.sucursales.update({ where: { id }, data: patch });
    if (marcaPrincipal) {
      await asegurarUnaPrincipal(tx, id, patch.es_principal === true);
    }
    return await tx.sucursales.findUnique({ where: { id }, include: includeLocalidad });
  });

  await registrarAuditoria({
    entidad: 'sucursales',
    id_registro: id,
    accion: 'UPDATE',
    ...auditUser,
    datos_antes: antes,
    datos_despues: updated
  });
  return updated;
};

export const remove = async (id: number, auditUser: any = {}) => {
  const antes = await findById(id);
  if (!antes) throw Object.assign(new Error('Sucursal no encontrada'), { status: 404 });
  if (antes.es_principal) {
    throw Object.assign(
      new Error('No se puede eliminar la sucursal principal. Marcá otra como principal primero.'),
      { status: 400 }
    );
  }
  await prisma.sucursales.update({ where: { id }, data: { activo: false, es_principal: false } });
  await registrarAuditoria({
    entidad: 'sucursales',
    id_registro: id,
    accion: 'DELETE',
    ...auditUser,
    datos_antes: antes
  });
  return { mensaje: 'Sucursal eliminada (baja lógica)' };
};

/** Reactiva una sucursal dada de baja */
export const reactivar = async (id: number, auditUser: any = {}) => {
  const antes = await prisma.sucursales.findUnique({
    where: { id },
    include: includeLocalidad
  });
  if (!antes) throw Object.assign(new Error('Sucursal no encontrada'), { status: 404 });
  if (antes.activo) {
    throw Object.assign(new Error('La sucursal ya está activa'), { status: 400 });
  }
  const updated = await prisma.sucursales.update({
    where: { id },
    data: { activo: true },
    include: includeLocalidad
  });
  await registrarAuditoria({
    entidad: 'sucursales',
    id_registro: id,
    accion: 'UPDATE',
    ...auditUser,
    datos_antes: antes,
    datos_despues: updated
  });
  return updated;
};
