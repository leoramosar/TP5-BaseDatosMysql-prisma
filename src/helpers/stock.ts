import { prisma } from '../config/prisma.js';

export type TipoMovimientoStock = 'entrada' | 'salida' | 'ajuste' | 'devolucion';

function hoySinHora() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

/** Valida que el producto se pueda vender. */
export function assertProductoVendible(producto: any) {
  if (!producto || !producto.activo) {
    throw Object.assign(new Error('Producto inactivo o inexistente'), { status: 400 });
  }
  if (producto.caducidad && producto.fecha_vencimiento) {
    const venc = new Date(producto.fecha_vencimiento);
    venc.setHours(0, 0, 0, 0);
    if (venc < hoySinHora()) {
      throw Object.assign(new Error(`Producto vencido (${producto.nombre})`), { status: 400 });
    }
  }
}

export async function registrarMovimiento(params: {
  id_producto: number;
  tipo: TipoMovimientoStock;
  cantidad: number;
  motivo?: string;
  id_pedido?: number | null;
  id_compra?: number | null;
  tx?: any;
}) {
  const db = params.tx || prisma;
  const producto = await db.productos.findUnique({ where: { id: params.id_producto } });
  if (!producto) {
    throw Object.assign(new Error('Producto no encontrado'), { status: 404 });
  }

  const stock_antes = producto.stock;
  let stock_despues = stock_antes;

  if (params.tipo === 'entrada' || params.tipo === 'devolucion') {
    stock_despues = stock_antes + params.cantidad;
  } else if (params.tipo === 'salida') {
    if (stock_antes < params.cantidad) {
      throw Object.assign(
        new Error(`Stock insuficiente de ${producto.nombre} (disponible: ${stock_antes})`),
        { status: 400 }
      );
    }
    stock_despues = stock_antes - params.cantidad;
  } else if (params.tipo === 'ajuste') {
    stock_despues = params.cantidad;
  }

  await db.productos.update({
    where: { id: params.id_producto },
    data: { stock: stock_despues }
  });

  await db.movimientos_stock.create({
    data: {
      id_producto: params.id_producto,
      tipo: params.tipo,
      cantidad: params.tipo === 'ajuste' ? Math.abs(stock_despues - stock_antes) : params.cantidad,
      stock_antes,
      stock_despues,
      motivo: params.motivo || null,
      id_pedido: params.id_pedido ?? null,
      id_compra: params.id_compra ?? null
    }
  });

  return { stock_antes, stock_despues };
}

/** Descuenta stock de todos los detalles de un pedido. */
export async function descontarStockPedido(id_pedido: number, tx?: any) {
  const db = tx || prisma;
  const detalles = await db.detalle_pedido.findMany({
    where: { id_pedido },
    include: { productos: true }
  });
  if (!detalles.length) {
    throw Object.assign(new Error('El pedido no tiene detalle para descontar stock'), { status: 400 });
  }

  for (const d of detalles) {
    assertProductoVendible(d.productos);
    await registrarMovimiento({
      id_producto: d.id_producto,
      tipo: 'salida',
      cantidad: d.cantidad,
      motivo: `Salida por pedido #${id_pedido}`,
      id_pedido,
      tx: db
    });
  }
}

/** Devuelve stock si se cancela un pedido que ya descontó. */
export async function devolverStockPedido(id_pedido: number, tx?: any) {
  const db = tx || prisma;
  const detalles = await db.detalle_pedido.findMany({ where: { id_pedido } });
  for (const d of detalles) {
    await registrarMovimiento({
      id_producto: d.id_producto,
      tipo: 'devolucion',
      cantidad: d.cantidad,
      motivo: `Devolución por cancelación pedido #${id_pedido}`,
      id_pedido,
      tx: db
    });
  }
}

export function calcularTotalesDetalle(detalles: Array<{ cantidad: number; precio_unitario: any }>) {
  const subtotal = detalles.reduce((acc, d) => acc + Number(d.cantidad) * Number(d.precio_unitario), 0);
  const iva = Math.round(subtotal * 0.21 * 100) / 100;
  const total = Math.round((subtotal + iva) * 100) / 100;
  return { subtotal, iva, total };
}
