import { prisma } from '../config/prisma.js';
import { validarTransicionEstado } from '../helpers/enviosEstado.js';
import { toDateOrNull } from '../helpers/fechas.js';
import { registrarAuditoria } from '../helpers/auditoria.js';

const includeAll = {
  companias_envios: true,
  sucursales: { include: { localidad: { include: { pais: true } } } },
  pedidos: { include: { clientes: true } },
  localidad: { include: { pais: true } }
};

function normalizar(data: any) {
  const d = { ...data };
  if ('fecha_envio' in d) d.fecha_envio = toDateOrNull(d.fecha_envio);
  if (d.id_localidad === '' || d.id_localidad === undefined) {
    d.id_localidad = d.id_localidad === undefined ? undefined : null;
  } else if (d.id_localidad != null) d.id_localidad = Number(d.id_localidad);
  if (d.id_compania === '') d.id_compania = null;
  else if (d.id_compania != null) d.id_compania = Number(d.id_compania);
  if (d.id_sucursal === '') d.id_sucursal = null;
  else if (d.id_sucursal != null) d.id_sucursal = Number(d.id_sucursal);
  if (d.id_pedido != null) d.id_pedido = Number(d.id_pedido);
  return d;
}

/** Coherencia tipo ↔ estado (evita despacho+retirado, retiro+en_camino, etc.) */
function validarTipoYEstado(tipo: string, estado: string | undefined | null) {
  if (!estado) return;
  if (tipo === 'despacho' && ['retirado'].includes(estado)) {
    throw Object.assign(
      new Error('Un despacho no puede estar en estado retirado (usá entregado / en_camino / preparando)'),
      { status: 400 }
    );
  }
  if (tipo === 'retiro' && ['en_camino', 'entregado'].includes(estado)) {
    throw Object.assign(
      new Error('Un retiro no usa en_camino/entregado (usá preparando o retirado)'),
      { status: 400 }
    );
  }
}

export const findAll = async (filtros: { id_cliente?: number } = {}) => {
  const where: any = { activo: true };
  if (filtros.id_cliente) {
    where.pedidos = { id_cliente: Number(filtros.id_cliente), activo: true };
  }
  return await prisma.envios.findMany({
    where,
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
  const tipo = body.tipo_envio || 'despacho';

  const pedido = await prisma.pedidos.findFirst({
    where: { id: body.id_pedido, activo: true },
    include: {
      clientes: {
        select: {
          direccion: true,
          id_localidad: true,
          razon_social: true,
          user: { select: { nombre: true, apellido: true } }
        }
      }
    }
  });
  if (!pedido) throw Object.assign(new Error('Pedido no encontrado'), { status: 404 });
  if (['pendiente', 'cancelado'].includes(pedido.estado)) {
    throw Object.assign(new Error('Solo se puede enviar un pedido confirmado o facturado'), { status: 400 });
  }

  // Unique en id_pedido: un pedido = un envío (aunque esté dado de baja)
  const yaTiene = await prisma.envios.findFirst({
    where: { id_pedido: Number(body.id_pedido) },
    select: { id: true, tipo_envio: true, estado: true, activo: true }
  });
  if (yaTiene) {
    const hint = yaTiene.activo
      ? 'Para pasar de despacho a retiro (o al revés), usá Editar en ese envío; no crees uno nuevo.'
      : 'Ese envío está dado de baja; reactivá o contactá admin — no se puede crear otro para el mismo pedido.';
    throw Object.assign(
      new Error(
        `El pedido #${body.id_pedido} ya tiene el envío #${yaTiene.id} (${yaTiene.tipo_envio}, ${yaTiene.estado}` +
          `${yaTiene.activo ? '' : ', inactivo'}` +
          `). ${hint}`
      ),
      { status: 400 }
    );
  }

  validarTipoYEstado(tipo, body.estado || 'preparando');

  if (tipo === 'despacho') {
    body.id_sucursal = null;
    if (!body.id_compania) {
      throw Object.assign(new Error('Un despacho requiere compañía de envío'), { status: 400 });
    }
    if (!body.direccion && pedido.clientes?.direccion) {
      body.direccion = pedido.clientes.direccion;
    }
    if ((body.id_localidad == null || body.id_localidad === '') && pedido.clientes?.id_localidad != null) {
      body.id_localidad = pedido.clientes.id_localidad;
    }
    if (!body.direccion) {
      throw Object.assign(
        new Error('El cliente no tiene dirección. Pedile que complete Mis datos.'),
        { status: 400 }
      );
    }
  } else if (tipo === 'retiro') {
    body.id_compania = null;
    let sucursal = null;
    if (body.id_sucursal) {
      sucursal = await prisma.sucursales.findFirst({
        where: { id: Number(body.id_sucursal), activo: true }
      });
    } else {
      sucursal = await prisma.sucursales.findFirst({
        where: { activo: true, es_principal: true }
      });
      if (!sucursal) {
        sucursal = await prisma.sucursales.findFirst({ where: { activo: true }, orderBy: { id: 'asc' } });
      }
    }
    if (!sucursal) {
      throw Object.assign(
        new Error('No hay sucursales activas. Configurá una sucursal para retiros.'),
        { status: 400 }
      );
    }
    body.id_sucursal = sucursal.id;
    body.direccion = sucursal.direccion;
    body.id_localidad = sucursal.id_localidad;
    if (!body.estado || body.estado === 'preparando') {
      // retiro recién creado suele quedar listo para retirar
      body.estado = body.estado || 'preparando';
    }
  }

  const created = await prisma.envios.create({ data: body });
  await registrarAuditoria({
    entidad: 'envios',
    id_registro: created.id,
    accion: 'CREATE',
    ...auditUser,
    datos_despues: created
  });
  return await findById(created.id);
};

export const update = async (id: number, data: any, auditUser: any = {}) => {
  const ex = await findById(id);
  if (!ex) throw Object.assign(new Error('Envío no encontrado'), { status: 404 });
  validarTransicionEstado(ex.estado, data.estado);

  const body = normalizar(data);
  const tipo = body.tipo_envio || ex.tipo_envio;
  const estadoFinal = body.estado || ex.estado;

  // Envío finalizado: solo lectura (no cambiar tipo ni destino)
  if (['entregado', 'retirado', 'cancelado'].includes(ex.estado)) {
    const pideCambioTipo = data.tipo_envio != null && data.tipo_envio !== ex.tipo_envio;
    const pideDestino =
      data.direccion != null ||
      data.id_sucursal != null ||
      data.id_compania != null ||
      data.id_localidad != null;
    if (pideCambioTipo || pideDestino) {
      throw Object.assign(
        new Error(`No se puede modificar un envío en estado ${ex.estado}`),
        { status: 400 }
      );
    }
  }

  validarTipoYEstado(tipo, estadoFinal);

  if (tipo === 'retiro') {
    body.id_compania = null;
    let idSuc = body.id_sucursal != null ? Number(body.id_sucursal) : ex.id_sucursal;
    if (!idSuc) {
      const principal = await prisma.sucursales.findFirst({
        where: { activo: true, es_principal: true }
      });
      idSuc = principal?.id ?? null;
    }
    if (!idSuc) {
      throw Object.assign(new Error('Retiro requiere sucursal'), { status: 400 });
    }
    const suc = await prisma.sucursales.findFirst({
      where: { id: Number(idSuc), activo: true }
    });
    if (!suc) throw Object.assign(new Error('Sucursal inválida'), { status: 400 });
    body.id_sucursal = suc.id;
    body.direccion = suc.direccion;
    body.id_localidad = suc.id_localidad;
  }

  if (tipo === 'despacho') {
    body.id_sucursal = null;
    if (body.id_compania == null && ex.id_compania == null && data.tipo_envio === 'despacho') {
      throw Object.assign(new Error('Un despacho requiere compañía de envío'), { status: 400 });
    }
    // Si cambió de retiro → despacho (o no mandaron dirección), usar datos del cliente
    const cambioADespacho = data.tipo_envio === 'despacho' && ex.tipo_envio === 'retiro';
    if (cambioADespacho || !body.direccion) {
      const pedido = await prisma.pedidos.findFirst({
        where: { id: ex.id_pedido },
        include: { clientes: { select: { direccion: true, id_localidad: true } } }
      });
      if (cambioADespacho || !body.direccion) {
        if (pedido?.clientes?.direccion) body.direccion = pedido.clientes.direccion;
        if (pedido?.clientes?.id_localidad != null) body.id_localidad = pedido.clientes.id_localidad;
      }
      if (!body.direccion && !ex.direccion) {
        throw Object.assign(
          new Error('El cliente no tiene dirección. Pedile que complete Mis datos.'),
          { status: 400 }
        );
      }
      if (!body.direccion) body.direccion = ex.direccion;
    }
  }

  const updated = await prisma.envios.update({ where: { id }, data: body });
  await registrarAuditoria({
    entidad: 'envios',
    id_registro: id,
    accion: data.estado && data.estado !== ex.estado ? 'ESTADO' : 'UPDATE',
    ...auditUser,
    datos_antes: ex,
    datos_despues: updated
  });
  return await findById(id);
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
