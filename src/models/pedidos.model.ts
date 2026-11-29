import { prisma } from '../config/prisma.js';
import { pedidos_estado } from '../../generated/prisma/enums.js';

export const findAll = async (filtros: any = {}) => {
  const where: any = {};
  
  if (filtros.estado) {
    // Validar que sea uno de los valores del enum
    if (!Object.values(pedidos_estado).includes(filtros.estado)) {
      throw Object.assign(new Error('Estado inválido'), { status: 400 });
    }
    where.estado = filtros.estado;
  }

  if (filtros.id_cliente) where.id_cliente = Number(filtros.id_cliente);

  return await prisma.pedidos.findMany({
    where,
    include: {
      clientes: { select: { nombre: true } },
      empleados: { select: { nombre: true, apellido: true } }
    },
    orderBy: { fecha: 'desc' }
  });
};

export const findById = async (id: number) => {
  return await prisma.pedidos.findUnique({
    where: { id },
    include: {
      clientes: true,
      empleados: true,
      detalle_pedido: {
        include: { productos: true }
      }
    }
  });
};

export const create = async (data: any) => {
  return await prisma.pedidos.create({ data });
};

export const update = async (id: number, data: any) => {
  return await prisma.pedidos.update({ where: { id }, data });
};

export const remove = async (id: number) => {
  return await prisma.pedidos.delete({ where: { id } });
};

// Detalle: agregar producto a un pedido (clave compuesta id_pedido + id_producto)
export const addDetalle = async (id_pedido: number, data: any) => {
  const { id_producto, cantidad, precio_unitario, numero_serie } = data;

  const producto = await prisma.productos.findUnique({ where: { id: Number(id_producto) } });
  if (!producto) {
    throw Object.assign(new Error('Producto no encontrado'), { status: 404 });
  }
  if (producto.tiene_serie && !numero_serie) {
    throw Object.assign(new Error('Este producto requiere numero_serie'), { status: 400 });
  }

  return await prisma.detalle_pedido.upsert({
    where: {
      id_pedido_id_producto: {
        id_pedido: id_pedido,
        id_producto: Number(id_producto)
      }
    },
    update: {
      cantidad: { increment: cantidad },
      ...(numero_serie ? { numero_serie } : {})
    },
    create: {
      id_pedido,
      id_producto: Number(id_producto),
      cantidad,
      precio_unitario,
      numero_serie: numero_serie || null
    },
  });
};

// AGREGACIÓN: cantidad de pedidos por mes
export const totalPorMes = async () => {
  const rows = await prisma.$queryRaw<Array<{ mes: string; cantidad_pedidos: bigint }>>`
    SELECT DATE_FORMAT(fecha, '%Y-%m') AS mes,
           COUNT(*) AS cantidad_pedidos
    FROM pedidos
    GROUP BY DATE_FORMAT(fecha, '%Y-%m')
    ORDER BY mes DESC
  `;

  return rows.map((r) => ({
    mes: r.mes,
    cantidad_pedidos: Number(r.cantidad_pedidos)
  }));
};

// AGREGACIÓN: IVA por mes (facturación embebida en pedidos)
export const ivaPorMes = async () => {
  const rows = await prisma.$queryRaw<Array<{
    mes: string;
    total_subtotal: any;
    total_iva: any;
    total_facturado: any;
  }>>`
    SELECT DATE_FORMAT(fecha_factura, '%Y-%m') AS mes,
           SUM(subtotal) AS total_subtotal,
           SUM(iva) AS total_iva,
           SUM(total) AS total_facturado
    FROM pedidos
    WHERE numero_factura IS NOT NULL
    GROUP BY DATE_FORMAT(fecha_factura, '%Y-%m')
    ORDER BY mes DESC
  `;

  return rows.map((r) => ({
    mes: r.mes,
    total_subtotal: Number(r.total_subtotal),
    total_iva: Number(r.total_iva),
    total_facturado: Number(r.total_facturado)
  }));
};