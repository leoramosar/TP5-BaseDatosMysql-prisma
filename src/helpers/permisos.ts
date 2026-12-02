import { prisma } from '../config/prisma.js';
import type { JwtUser } from '../types/express.js';

/** Catálogo de módulos del menú (código = permiso) */
export const MODULOS_MENU = [
  { codigo: 'usuarios', nombre: 'Usuarios', ruta_menu: 'usuarios.html', orden: 10 },
  { codigo: 'paises', nombre: 'Paises', ruta_menu: 'paises.html', orden: 20 },
  { codigo: 'localidades', nombre: 'Localidades', ruta_menu: 'localidades.html', orden: 30 },
  { codigo: 'categorias', nombre: 'Categorias', ruta_menu: 'categorias.html', orden: 40 },
  { codigo: 'productos', nombre: 'Productos', ruta_menu: 'productos.html', orden: 50 },
  { codigo: 'clientes', nombre: 'Clientes', ruta_menu: 'clientes.html', orden: 60 },
  { codigo: 'empleados', nombre: 'Empleados', ruta_menu: 'empleados.html', orden: 70 },
  { codigo: 'proveedores', nombre: 'Proveedores', ruta_menu: 'proveedores.html', orden: 80 },
  { codigo: 'companias', nombre: 'Companias', ruta_menu: 'companias.html', orden: 90 },
  { codigo: 'sucursales', nombre: 'Sucursales', ruta_menu: 'sucursales.html', orden: 95 },
  { codigo: 'pedidos', nombre: 'Pedidos', ruta_menu: 'pedidos.html', orden: 100 },
  { codigo: 'compras', nombre: 'Compras', ruta_menu: 'compras.html', orden: 110 },
  { codigo: 'envios', nombre: 'Envios', ruta_menu: 'envios.html', orden: 120 },
  { codigo: 'stock', nombre: 'Stock', ruta_menu: 'movimientos.html', orden: 130 },
  { codigo: 'historial', nombre: 'Historial', ruta_menu: 'auditoria.html', orden: 140 }
] as const;

export type CodigoPermiso = (typeof MODULOS_MENU)[number]['codigo'];

/** Mapa ruta API → permiso requerido */
export const RUTA_A_PERMISO: Record<string, CodigoPermiso> = {
  '/usuarios': 'usuarios',
  '/paises': 'paises',
  '/localidades': 'localidades',
  '/categorias': 'categorias',
  '/productos': 'productos',
  '/clientes': 'clientes',
  '/empleados': 'empleados',
  '/proveedores': 'proveedores',
  '/companias': 'companias',
  '/sucursales': 'sucursales',
  '/pedidos': 'pedidos',
  '/compras': 'compras',
  '/envios': 'envios',
  '/movimientos-stock': 'stock',
  '/auditoria': 'historial'
};

export async function seedPermisosSiFaltan() {
  for (const m of MODULOS_MENU) {
    await prisma.permisos.upsert({
      where: { codigo: m.codigo },
      update: {
        nombre: m.nombre,
        ruta_menu: m.ruta_menu,
        orden: m.orden,
        activo: true
      },
      create: {
        codigo: m.codigo,
        nombre: m.nombre,
        ruta_menu: m.ruta_menu,
        orden: m.orden,
        descripcion: `Acceso al módulo ${m.nombre}`
      }
    });
  }
}

export async function permisosDeEmpleado(id_empleado: number): Promise<string[]> {
  const rows = await prisma.empleado_permisos.findMany({
    where: { id_empleado },
    include: { permisos: { select: { codigo: true, activo: true } } }
  });
  return rows
    .filter((r) => r.permisos.activo)
    .map((r) => r.permisos.codigo);
}

export async function asignarPermisosEmpleado(
  id_empleado: number,
  codigos: string[],
  tx?: any
) {
  const db = tx || prisma;
  const unicos = [...new Set((codigos || []).map((c) => String(c).trim()).filter(Boolean))];

  const lista = await db.permisos.findMany({
    where: { codigo: { in: unicos }, activo: true }
  });

  if (lista.length !== unicos.length) {
    const encontrados = new Set(lista.map((p: any) => p.codigo));
    const faltan = unicos.filter((c) => !encontrados.has(c));
    throw Object.assign(new Error(`Permisos inválidos: ${faltan.join(', ')}`), { status: 400 });
  }

  await db.empleado_permisos.deleteMany({ where: { id_empleado } });
  if (lista.length) {
    await db.empleado_permisos.createMany({
      data: lista.map((p: any) => ({
        id_empleado,
        id_permiso: p.id
      }))
    });
  }
}

export function esAdmin(user?: JwtUser) {
  return user?.rol === 'ADMIN';
}

export async function usuarioTienePermiso(
  user: JwtUser | undefined,
  codigo: string
): Promise<boolean> {
  if (!user) return false;
  if (user.rol === 'ADMIN') return true;
  if (user.rol !== 'EMPLOYEE' || !user.id_empleado) return false;
  const lista = await permisosDeEmpleado(Number(user.id_empleado));
  return lista.includes(codigo);
}
