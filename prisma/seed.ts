import { PrismaClient } from '../generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';
import 'dotenv/config';
import bcrypt from 'bcrypt';

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL as string
});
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
      { nombre: 'Snacks', descripcion: 'Galletas y snacks' },
      { nombre: 'Almacén', descripcion: 'Aceites, arroz y abarrotes' }
    ],
    skipDuplicates: true
  });

  // 2. Proveedores (campo cuit se usa como RUC)
  await prisma.proveedores.createMany({
    data: [
      { nombre: 'Backus', cuit: '20100070970', telefono: '014188000', email: 'ventas@backus.pe', direccion: 'Av. Javier Prado Este 4200', id_localidad: caba.id },
      { nombre: 'Ajeper', cuit: '20100128218', telefono: '016151515', email: 'contacto@ajegroup.com', direccion: 'Av. Nicolás Arriola 740', id_localidad: caba.id },
      { nombre: 'Alicorp', cuit: '20100055237', telefono: '013151313', email: 'info@alicorp.com.pe', direccion: 'Calle Las Begonias 441', id_localidad: caba.id }
    ],
    skipDuplicates: true
  });

  // 3. Clientes
  await prisma.clientes.createMany({
    data: [
      { nombre: 'Supermercado Metro Surco', cuit: '20100070999', telefono: '016177000', email: 'compras@metro.pe', direccion: 'Av. Primavera 1350', id_localidad: caba.id },
      { nombre: 'Bodega Doña Rosa', cuit: '10456789012', telefono: '054221122', email: 'rosa@bodega.pe', direccion: 'Calle Mercaderes 120', id_localidad: cordoba.id }
    ],
    skipDuplicates: true
  });

  // 4. Empleados
  await prisma.empleados.createMany({
    data: [
      {
        nombre: 'Juan',
        apellido: 'Quispe',
        puesto: 'Vendedor',
        salario: 2500,
        fecha_ingreso: new Date('2023-03-01'),
        fecha_nacimiento: new Date('1995-05-10'),
        edad: 30,
        tipo_contrato: 'efectivo',
        id_localidad: caba.id
      },
      {
        nombre: 'Ana',
        apellido: 'Huamán',
        puesto: 'Administrativa',
        salario: 2800,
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
      { nombre: 'Olva Courier', telefono: '015001000', costo_base: 15, id_localidad: caba.id },
      { nombre: 'Shalom Empresarial', telefono: '014241000', costo_base: 12, id_localidad: caba.id }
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
      { nombre: 'Inca Kola 2.25L', precio: 8.5, stock: 100, id_categoria: findCat('Bebidas'), id_proveedor: findProv('Backus'), tiene_serie: false, caducidad: true, fecha_vencimiento: new Date('2027-01-01') },
      { nombre: 'Agua San Luis 625ml', precio: 2.5, stock: 200, id_categoria: findCat('Bebidas'), id_proveedor: findProv('Aje'), tiene_serie: false, caducidad: true, fecha_vencimiento: new Date('2026-12-01') },
      { nombre: 'Galletas Casino', precio: 3.2, stock: 150, id_categoria: findCat('Snacks'), id_proveedor: findProv('Alicorp'), tiene_serie: false, caducidad: true, fecha_vencimiento: new Date('2026-08-01') },
      { nombre: 'Papas Lay\'s Clásicas', precio: 4.5, stock: 80, id_categoria: findCat('Snacks'), id_proveedor: findProv('Alicorp'), tiene_serie: false, caducidad: true, fecha_vencimiento: new Date('2026-09-01') },
      { nombre: 'Aceite Primor 1L', precio: 9.9, stock: 60, id_categoria: findCat('Almacén'), id_proveedor: findProv('Alicorp'), tiene_serie: false, caducidad: true, fecha_vencimiento: new Date('2027-03-01') },
      { nombre: 'Heladera Comercial', precio: 3500, stock: 5, id_categoria: findCat('Almacén'), id_proveedor: findProv('Alicorp'), tiene_serie: true, caducidad: false, fecha_vencimiento: null }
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

  if (empleados.length && clientes.length && productos.length) {
    const pedido1 = await prisma.pedidos.create({
      data: {
        fecha: new Date('2025-06-01'),
        id_cliente: clientes[0].id,
        id_empleado: empleados[0].id,
        estado: 'facturado',
        numero_factura: 'F001-0001',
        fecha_factura: new Date('2025-06-01'),
        subtotal: 100,
        iva: 18,
        total: 118,
        detalle_pedido: {
          create: [
            { id_producto: productos[0].id, cantidad: 10, precio_unitario: 10 }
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
            { id_producto: productos[2].id, cantidad: 5, precio_unitario: 3.2 }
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
        numero_factura: 'F001-0002',
        fecha_factura: new Date('2025-07-10'),
        subtotal: 200,
        iva: 36,
        total: 236,
        detalle_pedido: {
          create: [
            { id_producto: productos[1].id, cantidad: 20, precio_unitario: 10 }
          ]
        }
      }
    });

    if (companias.length) {
      await prisma.envios.create({
        data: {
          id_pedido: pedido1.id,
          id_compania: companias[0].id,
          direccion: 'Av. Primavera 1350',
          id_localidad: caba.id,
          fecha_envio: new Date('2025-06-02'),
          tipo_envio: 'despacho',
          estado: 'entregado'
        }
      });
    }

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
  }

  console.log('✅ Datos cargados correctamente (Argentina: CABA, Córdoba)');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
