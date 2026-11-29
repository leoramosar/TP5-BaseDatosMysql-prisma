import { PrismaClient } from '../generated/prisma/client.js';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import 'dotenv/config';
import bcrypt from 'bcrypt';

const adapter = new PrismaMariaDb(process.env.DATABASE_URL as string);
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('🌱 Cargando datos de ejemplo...');

  // 0. Pais y localidades
  const argentina = await prisma.pais.upsert({
    where: { nombre: 'Argentina' },
    update: {},
    create: { nombre: 'Argentina' }
  });

  const caba = await prisma.localidad.upsert({
    where: { nombre_id_pais: { nombre: 'CABA', id_pais: argentina.id } },
    update: {},
    create: { nombre: 'CABA', id_pais: argentina.id }
  });

  const cordoba = await prisma.localidad.upsert({
    where: { nombre_id_pais: { nombre: 'Córdoba', id_pais: argentina.id } },
    update: {},
    create: { nombre: 'Córdoba', id_pais: argentina.id }
  });

  // 1. Categorías
  await prisma.categorias.createMany({
    data: [
      { nombre: 'Bebidas', descripcion: 'Gaseosas, aguas y jugos' },
      { nombre: 'Snacks', descripcion: 'Galletitas y alfajores' },
      { nombre: 'Almacén', descripcion: 'Aceites, harinas y pastas' }
    ],
    skipDuplicates: true
  });

  // 2. Proveedores
  await prisma.proveedores.createMany({
    data: [
      { nombre: 'Coca-Cola FEMSA', cuit: '30-12345678-1', telefono: '1145551111', email: 'ventas@coca.com', direccion: 'Av. Rivadavia 1000', id_localidad: caba.id },
      { nombre: 'Arcor S.A.', cuit: '30-87654321-2', telefono: '1145552222', email: 'contacto@arcor.com', direccion: 'Ruta 9 Km 50', id_localidad: cordoba.id },
      { nombre: 'Molinos Río de la Plata', cuit: '30-11111111-3', telefono: '1145553333', email: 'info@molinos.com', direccion: 'Av. Belgrano 2000', id_localidad: caba.id }
    ],
    skipDuplicates: true
  });

  // 3. Clientes
  await prisma.clientes.createMany({
    data: [
      { nombre: 'Supermercado El Sol', cuit: '20-11111111-1', telefono: '1144441111', email: 'compras@elsol.com', direccion: 'Av. Corrientes 500', id_localidad: caba.id },
      { nombre: 'Almacén Doña Rosa', cuit: '27-22222222-2', telefono: '1144442222', email: 'rosa@almacen.com', direccion: 'Calle Falsa 123', id_localidad: cordoba.id }
    ],
    skipDuplicates: true
  });

  // 4. Empleados
  await prisma.empleados.createMany({
    data: [
      {
        nombre: 'Juan',
        apellido: 'Pérez',
        puesto: 'Vendedor',
        salario: 850000,
        fecha_ingreso: new Date('2023-03-01'),
        fecha_nacimiento: new Date('1995-05-10'),
        edad: 30,
        tipo_contrato: 'efectivo',
        id_localidad: caba.id
      },
      {
        nombre: 'Ana',
        apellido: 'Gómez',
        puesto: 'Administrativa',
        salario: 900000,
        fecha_ingreso: new Date('2022-08-15'),
        fecha_nacimiento: new Date('1998-11-20'),
        edad: 27,
        tipo_contrato: 'contratado',
        id_localidad: caba.id
      }
    ],
    skipDuplicates: true
  });

  // 5. Compañías de envío
  await prisma.companias_envios.createMany({
    data: [
      { nombre: 'Andreani', telefono: '0800-333-3333', costo_base: 2500, id_localidad: caba.id },
      { nombre: 'Correo Argentino', telefono: '0800-777-7777', costo_base: 1800, id_localidad: caba.id }
    ],
    skipDuplicates: true
  });

  // 6. Productos
  const categorias = await prisma.categorias.findMany();
  const proveedores = await prisma.proveedores.findMany();

  const findCat = (nombre: string) => categorias.find(c => c.nombre === nombre)!.id;
  const findProv = (nombre: string) => proveedores.find(p => p.nombre.includes(nombre))!.id;

  await prisma.productos.createMany({
    data: [
      { nombre: 'Coca-Cola 2.25L', precio: 3500, stock: 100, id_categoria: findCat('Bebidas'), id_proveedor: findProv('Coca'), tiene_serie: false, fecha_vencimiento: new Date('2027-01-01') },
      { nombre: 'Agua Mineral 500ml', precio: 1200, stock: 200, id_categoria: findCat('Bebidas'), id_proveedor: findProv('Coca'), tiene_serie: false, fecha_vencimiento: new Date('2026-12-01') },
      { nombre: 'Alfajor Triple', precio: 900, stock: 150, id_categoria: findCat('Snacks'), id_proveedor: findProv('Arcor'), tiene_serie: false, fecha_vencimiento: new Date('2026-08-01') },
      { nombre: 'Galletitas Oreo', precio: 1500, stock: 80, id_categoria: findCat('Snacks'), id_proveedor: findProv('Arcor'), tiene_serie: false, fecha_vencimiento: new Date('2026-09-01') },
      { nombre: 'Aceite Girasol 1.5L', precio: 4200, stock: 60, id_categoria: findCat('Almacén'), id_proveedor: findProv('Molinos'), tiene_serie: false, fecha_vencimiento: new Date('2027-03-01') },
      { nombre: 'Heladera Comercial', precio: 450000, stock: 5, id_categoria: findCat('Almacén'), id_proveedor: findProv('Molinos'), tiene_serie: true, fecha_vencimiento: null }
    ],
    skipDuplicates: true
  });

  // 7. Usuario admin (password: password123)
  const passwordHash = await bcrypt.hash('password123', 10);
  await prisma.user.upsert({
    where: { email: 'emmanuel@test.com' },
    update: {},
    create: {
      nombre: 'Emmanuel',
      email: 'emmanuel@test.com',
      password: passwordHash,
      rol: 'ADMIN',
      activo: true
    }
  });

  // 8. Pedidos de ejemplo
  const empleados = await prisma.empleados.findMany();
  const clientes = await prisma.clientes.findMany();
  const productos = await prisma.productos.findMany();
  const companias = await prisma.companias_envios.findMany();

  const pedido1 = await prisma.pedidos.create({
    data: {
      fecha: new Date('2025-06-01'),
      id_cliente: clientes[0].id,
      id_empleado: empleados[0].id,
      estado: 'facturado',
      numero_factura: 'A-0001',
      fecha_factura: new Date('2025-06-01'),
      subtotal: 1000,
      iva: 210,
      total: 1210,
      detalle_pedido: {
        create: [
          { id_producto: productos[0].id, cantidad: 10, precio_unitario: 100 }
        ]
      }
    }
  });

  const pedido2 = await prisma.pedidos.create({
    data: {
      fecha: new Date('2025-06-05'),
      id_cliente: clientes[1].id,
      id_empleado: empleados[1].id,
      estado: 'pendiente',
      detalle_pedido: {
        create: [
          { id_producto: productos[2].id, cantidad: 5, precio_unitario: 900 }
        ]
      }
    }
  });

  await prisma.pedidos.create({
    data: {
      fecha: new Date('2025-07-10'),
      id_cliente: clientes[0].id,
      id_empleado: empleados[0].id,
      estado: 'facturado',
      numero_factura: 'A-0002',
      fecha_factura: new Date('2025-07-10'),
      subtotal: 2000,
      iva: 420,
      total: 2420,
      detalle_pedido: {
        create: [
          { id_producto: productos[1].id, cantidad: 20, precio_unitario: 100 }
        ]
      }
    }
  });

  // Envío despacho entregado
  await prisma.envios.create({
    data: {
      id_pedido: pedido1.id,
      id_compania: companias[0].id,
      direccion: 'Av. Corrientes 500',
      id_localidad: caba.id,
      fecha_envio: new Date('2025-06-02'),
      tipo_envio: 'despacho',
      estado: 'entregado'
    }
  });

  // Envío por retiro (sin compañía)
  await prisma.envios.create({
    data: {
      id_pedido: pedido2.id,
      id_compania: null,
      direccion: 'Retiro en depósito CABA',
      id_localidad: caba.id,
      fecha_envio: new Date('2025-06-07'),
      tipo_envio: 'retiro',
      estado: 'retirado'
    }
  });

  console.log('✅ Datos cargados correctamente');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
