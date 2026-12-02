import { prisma } from '../config/prisma.js';
import { compras_estado } from '../../generated/prisma/enums.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { toDateRequired } from '../helpers/fechas.js';
import { registrarMovimiento } from '../helpers/stock.js';
import { registrarAuditoria } from '../helpers/auditoria.js';

const includeListado: Prisma.comprasInclude = {
  proveedores: { select: { id: true, nombre: true } },
  empleados: {
    select: {
      id: true,
      user: { select: { nombre: true, apellido: true } }
    }
  },
  detalle_compra: {
    include: {
      productos: { select: { id: true, nombre: true } }
    }
  }
};

const includeDetalle: Prisma.comprasInclude = {
  proveedores: true,
  empleados: {
    select: {
      id: true,
      user: { select: { nombre: true, apellido: true } }
    }
  },
  detalle_compra: { include: { productos: true } }
};

export const findAll = async () => {
  return await prisma.compras.findMany({
    where: { activo: true },
    include: includeListado,
    orderBy: { fecha: 'desc' }
  });
};

export const findById = async (id: number) => {
  return await prisma.compras.findFirst({
    where: { id, activo: true },
    include: includeDetalle
  });
};

export const create = async (data: any, auditUser: any = {}) => {
  const id_proveedor = Number(data.id_proveedor);
  const proveedor = await prisma.proveedores.findUnique({ where: { id: id_proveedor } });
  if (!proveedor || !proveedor.activo) {
    throw Object.assign(new Error('Proveedor inactivo o inexistente'), { status: 400 });
  }

  let id_empleado: number | null = null;
  if (data.id_empleado != null && data.id_empleado !== '') {
    id_empleado = Number(data.id_empleado);
    const emp = await prisma.empleados.findUnique({ where: { id: id_empleado } });
    if (!emp || !emp.activo) {
      throw Object.assign(new Error('Empleado inactivo o inexistente'), { status: 400 });
    }
  } else if (auditUser?.id_empleado) {
    id_empleado = Number(auditUser.id_empleado);
  }

  const created = await prisma.compras.create({
    data: {
      fecha: toDateRequired(data.fecha, 'fecha inválida'),
      id_proveedor,
      id_empleado,
      estado: compras_estado.pendiente
    }
  });

  await registrarAuditoria({
    entidad: 'compras',
    id_registro: created.id,
    accion: 'CREATE',
    ...auditUser,
    datos_despues: created
  });

  return created;
};

export const addDetalle = async (id_compra: number, data: any) => {
  const compra = await findById(id_compra);
  if (!compra) throw Object.assign(new Error('Compra no encontrada'), { status: 404 });
  if (compra.estado !== compras_estado.pendiente) {
    throw Object.assign(new Error('Solo se puede agregar detalle a compras pendientes'), { status: 400 });
  }

  const id_producto = Number(data.id_producto);
  const cantidad = Number(data.cantidad);
  const precio_unitario = Number(data.precio_unitario);

  if (!Number.isInteger(cantidad) || cantidad < 1) {
    throw Object.assign(new Error('La cantidad debe ser mayor a 0'), { status: 400 });
  }
  if (Number.isNaN(precio_unitario) || precio_unitario < 0) {
    throw Object.assign(new Error('precio_unitario debe ser >= 0'), { status: 400 });
  }

  const producto = await prisma.productos.findUnique({ where: { id: id_producto } });
  if (!producto || !producto.activo) {
    throw Object.assign(new Error('Producto inactivo o inexistente'), { status: 400 });
  }

  return await prisma.detalle_compra.upsert({
    where: {
      id_compra_id_producto: {
        id_compra,
        id_producto
      }
    },
    update: {
      cantidad: { increment: cantidad },
      precio_unitario
    },
    create: {
      id_compra,
      id_producto,
      cantidad,
      precio_unitario
    }
  });
};

/** Recibir compra = entrada de stock */
export const recibir = async (id: number, auditUser: any = {}) => {
  const compra = await findById(id);
  if (!compra) throw Object.assign(new Error('Compra no encontrada'), { status: 404 });
  if (compra.estado !== compras_estado.pendiente) {
    throw Object.assign(new Error('Solo se pueden recibir compras pendientes'), { status: 400 });
  }
  if (!compra.detalle_compra.length) {
    throw Object.assign(new Error('La compra no tiene detalle'), { status: 400 });
  }

  const updated = await prisma.$transaction(async (tx) => {
    let total = 0;
    for (const d of compra.detalle_compra) {
      total += Number(d.cantidad) * Number(d.precio_unitario);
      await registrarMovimiento({
        id_producto: d.id_producto,
        tipo: 'entrada',
        cantidad: d.cantidad,
        motivo: `Entrada por compra #${id}`,
        id_compra: id,
        tx
      });
    }

    return await tx.compras.update({
      where: { id },
      data: {
        estado: compras_estado.recibida,
        total: Math.round(total * 100) / 100
      }
    });
  });

  await registrarAuditoria({
    entidad: 'compras',
    id_registro: id,
    accion: 'ESTADO',
    ...auditUser,
    datos_antes: compra,
    datos_despues: updated
  });

  return updated;
};

export const remove = async (id: number, auditUser: any = {}) => {
  const compra = await findById(id);
  if (!compra) throw Object.assign(new Error('Compra no encontrada'), { status: 404 });
  if (compra.estado === compras_estado.recibida) {
    throw Object.assign(new Error('No se puede eliminar una compra recibida (queda en historial)'), { status: 400 });
  }

  await prisma.compras.update({
    where: { id },
    data: { activo: false, estado: compras_estado.cancelada }
  });

  await registrarAuditoria({
    entidad: 'compras',
    id_registro: id,
    accion: 'DELETE',
    ...auditUser,
    datos_antes: compra
  });

  return { mensaje: 'Compra anulada (baja lógica)' };
};
