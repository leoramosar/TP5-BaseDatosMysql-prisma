import { prisma } from '../config/prisma.js';
import { pedidos_estado } from '../../generated/prisma/enums.js';
import { validarTransicionPedido } from '../helpers/pedidosEstado.js';
import {
  assertProductoVendible,
  calcularTotalesDetalle,
  descontarStockPedido,
  devolverStockPedido
} from '../helpers/stock.js';
import { registrarAuditoria } from '../helpers/auditoria.js';
import { toDateOrNull, toDateRequired } from '../helpers/fechas.js';
import { nombreDisplayCliente } from '../helpers/persona.js';

export const findAll = async (filtros: any = {}) => {
  const where: any = { activo: true };

  if (filtros.estado) {
    if (!Object.values(pedidos_estado).includes(filtros.estado)) {
      throw Object.assign(new Error('Estado inválido'), { status: 400 });
    }
    where.estado = filtros.estado;
  }

  if (filtros.id_cliente) where.id_cliente = Number(filtros.id_cliente);

  const rows = await prisma.pedidos.findMany({
    where,
    include: {
      clientes: {
        select: {
          id: true,
          razon_social: true,
          direccion: true,
          id_localidad: true,
          telefono: true,
          email: true,
          user: { select: { nombre: true, apellido: true } }
        }
      },
      empleados: {
        select: {
          id: true,
          user: { select: { nombre: true, apellido: true, email: true } }
        }
      },
      detalle_pedido: {
        include: { productos: { select: { id: true, nombre: true } } }
      },
      envios: {
        select: {
          id: true,
          estado: true,
          tipo_envio: true,
          fecha_envio: true,
          direccion: true,
          activo: true
        }
      }
    },
    orderBy: { fecha: 'desc' }
  });

  return rows.map((p) => enriquecerPedidoRespuesta(p));
};

function conTotalesDesdeDetalle<T extends { total?: any; subtotal?: any; iva?: any; detalle_pedido?: any[] }>(
  pedido: T
): T {
  if (pedido.total != null && pedido.total !== '') return pedido;
  const dets = pedido.detalle_pedido || [];
  if (!dets.length) return pedido;
  const totals = calcularTotalesDetalle(dets);
  return { ...pedido, subtotal: totals.subtotal, iva: totals.iva, total: totals.total };
}

/** Aplana empleado.user → nombre/apellido para no romper el front */
function aplanarEmpleado(emp: any) {
  if (!emp) return emp;
  return {
    id: emp.id,
    nombre: emp.user?.nombre ?? emp.nombre ?? '',
    apellido: emp.user?.apellido ?? emp.apellido ?? '',
    email: emp.user?.email ?? null
  };
}

function aplanarCliente(cli: any) {
  if (!cli) return cli;
  return {
    ...cli,
    nombre: nombreDisplayCliente(cli)
  };
}

/** Totales + estado_envio legible para el front (sin inventar en el cliente) */
function enriquecerPedidoRespuesta(pedido: any) {
  const base = conTotalesDesdeDetalle(pedido);
  const envio = base.envios;
  let estado_envio = 'sin confirmar';
  if (envio && envio.activo !== false) {
    estado_envio = envio.estado || 'sin confirmar';
  }
  return {
    ...base,
    clientes: aplanarCliente(base.clientes),
    empleados: aplanarEmpleado(base.empleados),
    estado_envio
  };
}

export const findById = async (id: number) => {
  const pedido = await prisma.pedidos.findFirst({
    where: { id, activo: true },
    include: {
      clientes: {
        select: {
          id: true,
          razon_social: true,
          email: true,
          telefono: true,
          direccion: true,
          id_localidad: true,
          user: { select: { nombre: true, apellido: true } }
        }
      },
      empleados: {
        select: {
          id: true,
          user: { select: { nombre: true, apellido: true, email: true } }
        }
      },
      detalle_pedido: {
        include: {
          productos: {
            select: { id: true, nombre: true, precio: true, stock: true, tiene_serie: true }
          }
        },
        orderBy: { id_producto: 'asc' }
      },
      envios: {
        select: {
          id: true,
          estado: true,
          tipo_envio: true,
          fecha_envio: true,
          direccion: true,
          activo: true
        }
      }
    }
  });
  if (!pedido) return null;
  return enriquecerPedidoRespuesta(pedido);
};

async function assertClienteActivo(id_cliente: number) {
  const cliente = await prisma.clientes.findUnique({ where: { id: id_cliente } });
  if (!cliente || !cliente.activo) {
    throw Object.assign(new Error('Cliente inactivo o inexistente'), { status: 400 });
  }
  if (cliente.approval_status !== 'approved') {
    throw Object.assign(
      new Error('Cliente no aprobado: no puede generar pedidos hasta approval'),
      { status: 403 }
    );
  }
}

async function assertEmpleadoActivoSiHay(id_empleado: number | null) {
  if (id_empleado == null) return;
  const empleado = await prisma.empleados.findUnique({ where: { id: id_empleado } });
  if (!empleado || !empleado.activo) {
    throw Object.assign(new Error('Empleado inactivo o inexistente'), { status: 400 });
  }
}

/**
 * Asigna empleado si viene en el body.
 * Si no viene: intenta el primer activo; si no hay, deja null (ADMIN sin ficha).
 */
export async function resolverEmpleadoPedido(id_empleado?: number | null): Promise<number | null> {
  if (id_empleado != null && id_empleado !== '') {
    const emp = await prisma.empleados.findUnique({ where: { id: Number(id_empleado) } });
    if (emp && emp.activo) return emp.id;
    throw Object.assign(new Error('Empleado inactivo o inexistente'), { status: 400 });
  }
  const primero = await prisma.empleados.findFirst({
    where: { activo: true },
    orderBy: { id: 'asc' }
  });
  return primero?.id ?? null;
}

export const create = async (data: any, auditUser: any = {}) => {
  const id_cliente = Number(data.id_cliente);
  const id_empleado = await resolverEmpleadoPedido(data.id_empleado);
  await assertClienteActivo(id_cliente);
  await assertEmpleadoActivoSiHay(id_empleado);

  const items: Array<{
    id_producto: number;
    cantidad: number;
    numero_serie?: string | null;
  }> = Array.isArray(data.items) ? data.items : [];

  if (items.length) {
    return await createConItems(
      {
        fecha: data.fecha,
        id_cliente,
        id_empleado,
        estado: data.estado || 'pendiente',
        items
      },
      auditUser
    );
  }

  const created = await prisma.pedidos.create({
    data: {
      fecha: toDateRequired(data.fecha, 'fecha inválida'),
      id_cliente,
      id_empleado,
      estado: data.estado || 'pendiente'
    }
  });
  await registrarAuditoria({
    entidad: 'pedidos',
    id_registro: created.id,
    accion: 'CREATE',
    ...auditUser,
    datos_despues: created
  });
  return created;
};

/** Pedido + líneas en un solo paso (flujo cliente / carrito) */
export const createConItems = async (
  data: {
    fecha: any;
    id_cliente: number;
    id_empleado: number | null;
    estado?: string;
    items: Array<{ id_producto: number; cantidad: number; numero_serie?: string | null }>;
  },
  auditUser: any = {}
) => {
  if (!data.items?.length) {
    throw Object.assign(new Error('El pedido debe tener al menos un producto'), { status: 400 });
  }

  const created = await prisma.$transaction(async (tx) => {
    const pedido = await tx.pedidos.create({
      data: {
        fecha: toDateRequired(data.fecha, 'fecha inválida'),
        id_cliente: data.id_cliente,
        id_empleado: data.id_empleado,
        estado: (data.estado as any) || 'pendiente'
      }
    });

    for (const raw of data.items) {
      const id_producto = Number(raw.id_producto);
      const cantidad = Number(raw.cantidad);
      if (!id_producto || !(cantidad >= 1)) {
        throw Object.assign(new Error('Cada ítem necesita id_producto y cantidad >= 1'), { status: 400 });
      }

      const producto = await tx.productos.findUnique({ where: { id: id_producto } });
      if (!producto) {
        throw Object.assign(new Error(`Producto ${id_producto} no encontrado`), { status: 404 });
      }
      assertProductoVendible(producto);

      if (producto.tiene_serie && !raw.numero_serie) {
        throw Object.assign(
          new Error(`El producto ${producto.nombre} requiere numero_serie`),
          { status: 400 }
        );
      }
      if (producto.stock < cantidad) {
        throw Object.assign(
          new Error(`Stock insuficiente de ${producto.nombre} (disponible: ${producto.stock})`),
          { status: 400 }
        );
      }

      await tx.detalle_pedido.create({
        data: {
          id_pedido: pedido.id,
          id_producto,
          cantidad,
          precio_unitario: producto.precio,
          numero_serie: raw.numero_serie || null
        }
      });
    }

    const detalles = await tx.detalle_pedido.findMany({ where: { id_pedido: pedido.id } });
    const totals = calcularTotalesDetalle(detalles);
    await tx.pedidos.update({
      where: { id: pedido.id },
      data: {
        subtotal: totals.subtotal,
        iva: totals.iva,
        total: totals.total
      }
    });

    const full = await tx.pedidos.findFirst({
      where: { id: pedido.id },
      include: {
        clientes: {
          select: {
            id: true,
            razon_social: true,
            user: { select: { nombre: true, apellido: true } }
          }
        },
        detalle_pedido: {
          include: { productos: { select: { id: true, nombre: true } } }
        },
        envios: {
          select: {
            id: true,
            estado: true,
            tipo_envio: true,
            fecha_envio: true,
            direccion: true,
            activo: true
          }
        }
      }
    });
    return enriquecerPedidoRespuesta(full);
  });

  await registrarAuditoria({
    entidad: 'pedidos',
    id_registro: created!.id,
    accion: 'CREATE',
    ...auditUser,
    datos_despues: created
  });

  return created;
};

export const update = async (id: number, data: any, auditUser: any = {}) => {
  const actual = await findById(id);
  if (!actual) throw Object.assign(new Error('Pedido no encontrado'), { status: 404 });

  if (actual.estado === 'facturado') {
    throw Object.assign(new Error('No se puede editar un pedido facturado'), { status: 400 });
  }
  if (actual.estado === 'cancelado') {
    throw Object.assign(new Error('No se puede editar un pedido cancelado'), { status: 400 });
  }

  const estadoNuevo = data.estado || actual.estado;
  validarTransicionPedido(actual.estado, data.estado);

  if (data.id_cliente !== undefined) {
    await assertClienteActivo(Number(data.id_cliente));
  }
  if (data.id_empleado !== undefined && data.id_empleado !== null && data.id_empleado !== '') {
    await assertEmpleadoActivoSiHay(Number(data.id_empleado));
  }

  const result = await prisma.$transaction(async (tx) => {
    let stock_descontado = actual.stock_descontado;
    const patch: any = {};

    if (data.fecha !== undefined) patch.fecha = toDateRequired(data.fecha, 'fecha inválida');
    if (data.id_cliente !== undefined) patch.id_cliente = Number(data.id_cliente);
    if (data.id_empleado !== undefined) {
      patch.id_empleado =
        data.id_empleado === null || data.id_empleado === ''
          ? null
          : Number(data.id_empleado);
    }

    // Confirmar o facturar: descontar stock una sola vez
    if (
      !stock_descontado &&
      (estadoNuevo === 'confirmado' || estadoNuevo === 'facturado') &&
      actual.estado === 'pendiente'
    ) {
      await descontarStockPedido(id, tx);
      stock_descontado = true;
      patch.stock_descontado = true;
    }

    // Cancelar: devolver stock si ya se había descontado
    if (estadoNuevo === 'cancelado' && stock_descontado) {
      await devolverStockPedido(id, tx);
      patch.stock_descontado = false;
      stock_descontado = false;
    }

    // Facturar: recalcular totales y exigir detalle
    if (estadoNuevo === 'facturado') {
      const detalles = await tx.detalle_pedido.findMany({ where: { id_pedido: id } });
      if (!detalles.length) {
        throw Object.assign(new Error('No se puede facturar un pedido sin detalle'), { status: 400 });
      }
      if (!stock_descontado) {
        await descontarStockPedido(id, tx);
        stock_descontado = true;
        patch.stock_descontado = true;
      }
      const totals = calcularTotalesDetalle(detalles);
      patch.subtotal = totals.subtotal;
      patch.iva = totals.iva;
      patch.total = totals.total;
      patch.fecha_factura = data.fecha_factura
        ? toDateRequired(data.fecha_factura, 'fecha_factura inválida')
        : new Date();
      patch.numero_factura = data.numero_factura || actual.numero_factura || `F-${id}-${Date.now()}`;
    }

    if (data.estado) patch.estado = data.estado;
    if (data.fecha_factura !== undefined && estadoNuevo !== 'facturado') {
      patch.fecha_factura = toDateOrNull(data.fecha_factura);
    }
    if (data.numero_factura !== undefined && estadoNuevo !== 'facturado') {
      patch.numero_factura = data.numero_factura;
    }

    return await tx.pedidos.update({ where: { id }, data: patch });
  });

  await registrarAuditoria({
    entidad: 'pedidos',
    id_registro: id,
    accion: data.estado && data.estado !== actual.estado ? 'ESTADO' : 'UPDATE',
    ...auditUser,
    datos_antes: actual,
    datos_despues: result
  });

  return result;
};

/** Baja lógica. No permite borrar facturados (quedan en historial). */
export const remove = async (id: number, auditUser: any = {}) => {
  const actual = await findById(id);
  if (!actual) throw Object.assign(new Error('Pedido no encontrado'), { status: 404 });

  if (actual.estado === 'facturado') {
    throw Object.assign(
      new Error('No se puede eliminar un pedido facturado. Queda en historial.'),
      { status: 400 }
    );
  }

  if (actual.estado !== 'cancelado' && actual.stock_descontado) {
    await prisma.$transaction(async (tx) => {
      await devolverStockPedido(id, tx);
      await tx.pedidos.update({
        where: { id },
        data: { activo: false, estado: 'cancelado', stock_descontado: false }
      });
    });
  } else {
    await prisma.pedidos.update({
      where: { id },
      data: { activo: false, estado: actual.estado === 'cancelado' ? 'cancelado' : 'cancelado' }
    });
  }

  await registrarAuditoria({
    entidad: 'pedidos',
    id_registro: id,
    accion: 'DELETE',
    ...auditUser,
    datos_antes: actual
  });

  return { mensaje: 'Pedido anulado (baja lógica, queda en historial de auditoría)' };
};

export const addDetalle = async (id_pedido: number, data: any, auditUser: any = {}) => {
  const pedido = await findById(id_pedido);
  if (!pedido) throw Object.assign(new Error('Pedido no encontrado'), { status: 404 });
  if (['facturado', 'cancelado'].includes(pedido.estado)) {
    throw Object.assign(new Error('No se puede agregar detalle a un pedido ' + pedido.estado), { status: 400 });
  }
  if (pedido.stock_descontado) {
    throw Object.assign(new Error('El pedido ya descontó stock; no se puede modificar el detalle'), { status: 400 });
  }

  const { id_producto, cantidad, precio_unitario, numero_serie } = data;
  const producto = await prisma.productos.findUnique({ where: { id: Number(id_producto) } });
  if (!producto) throw Object.assign(new Error('Producto no encontrado'), { status: 404 });
  assertProductoVendible(producto);

  if (producto.tiene_serie && !numero_serie) {
    throw Object.assign(new Error('Este producto requiere numero_serie'), { status: 400 });
  }

  // Validar stock disponible (sin descontar todavía)
  const existente = await prisma.detalle_pedido.findUnique({
    where: {
      id_pedido_id_producto: { id_pedido, id_producto: Number(id_producto) }
    }
  });
  const cantidadFinal = (existente?.cantidad || 0) + Number(cantidad);
  if (producto.stock < cantidadFinal) {
    throw Object.assign(
      new Error(`Stock insuficiente de ${producto.nombre} (disponible: ${producto.stock})`),
      { status: 400 }
    );
  }

  const detalle = await prisma.detalle_pedido.upsert({
    where: {
      id_pedido_id_producto: {
        id_pedido,
        id_producto: Number(id_producto)
      }
    },
    update: {
      cantidad: { increment: Number(cantidad) },
      ...(numero_serie ? { numero_serie } : {})
    },
    create: {
      id_pedido,
      id_producto: Number(id_producto),
      cantidad: Number(cantidad),
      precio_unitario,
      numero_serie: numero_serie || null
    }
  });

  const todos = await prisma.detalle_pedido.findMany({ where: { id_pedido } });
  const totals = calcularTotalesDetalle(todos);
  await prisma.pedidos.update({
    where: { id: id_pedido },
    data: {
      subtotal: totals.subtotal,
      iva: totals.iva,
      total: totals.total
    }
  });

  await registrarAuditoria({
    entidad: 'detalle_pedido',
    id_registro: id_pedido,
    accion: 'UPDATE',
    ...auditUser,
    datos_despues: detalle
  });

  return detalle;
};

export const totalPorMes = async () => {
  const rows = await prisma.$queryRaw<Array<{ mes: string; cantidad_pedidos: bigint }>>`
    SELECT to_char(fecha, 'YYYY-MM') AS mes,
           COUNT(*)::bigint AS cantidad_pedidos
    FROM pedidos
    WHERE activo = true
    GROUP BY to_char(fecha, 'YYYY-MM')
    ORDER BY mes DESC
  `;

  return rows.map((r) => ({
    mes: r.mes,
    cantidad_pedidos: Number(r.cantidad_pedidos)
  }));
};

export const ivaPorMes = async () => {
  const rows = await prisma.$queryRaw<Array<{
    mes: string;
    total_subtotal: any;
    total_iva: any;
    total_facturado: any;
  }>>`
    SELECT to_char(fecha_factura, 'YYYY-MM') AS mes,
           SUM(subtotal) AS total_subtotal,
           SUM(iva) AS total_iva,
           SUM(total) AS total_facturado
    FROM pedidos
    WHERE numero_factura IS NOT NULL AND activo = true
    GROUP BY to_char(fecha_factura, 'YYYY-MM')
    ORDER BY mes DESC
  `;

  return rows.map((r) => ({
    mes: r.mes,
    total_subtotal: Number(r.total_subtotal),
    total_iva: Number(r.total_iva),
    total_facturado: Number(r.total_facturado)
  }));
};
