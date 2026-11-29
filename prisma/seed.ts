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

  // 0. País y localidades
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

  // 2. Proveedores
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

  // 6. Productos (con stock_minimo, uno bajo stock, uno vencido de ejemplo)
  const categorias = await prisma.categorias.findMany();
  const proveedores = await prisma.proveedores.findMany();

  const findCat = (nombre: string) => categorias.find(c => c.nombre === nombre)!.id;
  const findProv = (nombre: string) => proveedores.find(p => p.nombre.includes(nombre))!.id;

  const productosSeed = [
    {
      nombre: 'Inca Kola 2.25L',
      precio: 8.5,
      stock: 100,
      stock_minimo: 20,
      id_categoria: findCat('Bebidas'),
      id_proveedor: findProv('Backus'),
      tiene_serie: false,
      caducidad: true,
      fecha_vencimiento: new Date('2027-01-01')
    },
    {
      nombre: 'Agua San Luis 625ml',
      precio: 2.5,
      stock: 200,
      stock_minimo: 50,
      id_categoria: findCat('Bebidas'),
      id_proveedor: findProv('Aje'),
      tiene_serie: false,
      caducidad: true,
      fecha_vencimiento: new Date('2026-12-01')
    },
    {
      nombre: 'Galletas Casino',
      precio: 3.2,
      stock: 150,
      stock_minimo: 30,
      id_categoria: findCat('Snacks'),
      id_proveedor: findProv('Alicorp'),
      tiene_serie: false,
      caducidad: true,
      fecha_vencimiento: new Date('2026-08-01')
    },
    {
      nombre: "Papas Lay's Clásicas",
      precio: 4.5,
      stock: 8,
      stock_minimo: 15,
      id_categoria: findCat('Snacks'),
      id_proveedor: findProv('Alicorp'),
      tiene_serie: false,
      caducidad: true,
      fecha_vencimiento: new Date('2026-09-01')
    },
    {
      nombre: 'Aceite Primor 1L',
      precio: 9.9,
      stock: 60,
      stock_minimo: 10,
      id_categoria: findCat('Almacén'),
      id_proveedor: findProv('Alicorp'),
      tiene_serie: false,
      caducidad: true,
      fecha_vencimiento: new Date('2027-03-01')
    },
    {
      nombre: 'Heladera Comercial',
      precio: 3500,
      stock: 5,
      stock_minimo: 1,
      id_categoria: findCat('Almacén'),
      id_proveedor: findProv('Alicorp'),
      tiene_serie: true,
      caducidad: false,
      fecha_vencimiento: null
    },
    {
      nombre: 'Yogur Demo Vencido',
      precio: 1.5,
      stock: 12,
      stock_minimo: 5,
      id_categoria: findCat('Almacén'),
      id_proveedor: findProv('Alicorp'),
      tiene_serie: false,
      caducidad: true,
      fecha_vencimiento: new Date('2024-01-01'),
      activo: true
    }
  ];

  for (const p of productosSeed) {
    const existente = await prisma.productos.findFirst({ where: { nombre: p.nombre } });
    if (existente) {
      await prisma.productos.update({
        where: { id: existente.id },
        data: {
          stock: p.stock,
          stock_minimo: p.stock_minimo,
          precio: p.precio,
          caducidad: p.caducidad,
          fecha_vencimiento: p.fecha_vencimiento,
          activo: p.activo ?? true
        }
      });
    } else {
      await prisma.productos.create({ data: p });
    }
  }

  // Producto dado de baja lógica (historial)
  const bajaLogica = await prisma.productos.findFirst({ where: { nombre: 'Snack Descontinuado' } });
  if (!bajaLogica) {
    await prisma.productos.create({
      data: {
        nombre: 'Snack Descontinuado',
        precio: 2,
        stock: 0,
        stock_minimo: 0,
        id_categoria: findCat('Snacks'),
        id_proveedor: findProv('Alicorp'),
        tiene_serie: false,
        caducidad: false,
        activo: false
      }
    });
  }

  // 7. Usuario admin (password: password123)
  const passwordHash = await bcrypt.hash('password123', 10);
  const admin = await prisma.user.upsert({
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

  // 8. Pedidos / envíos de ejemplo (solo si no hay pedidos)
  const empleados = await prisma.empleados.findMany();
  const clientes = await prisma.clientes.findMany();
  const productos = await prisma.productos.findMany();
  const companias = await prisma.companias_envios.findMany();
  const hayPedidos = await prisma.pedidos.count();

  let pedidoFacturadoId: number | null = null;

  if (!hayPedidos && empleados.length && clientes.length && productos.length) {
    const inca = productos.find(p => p.nombre.includes('Inca Kola'))!;
    const galletas = productos.find(p => p.nombre.includes('Casino'))!;
    const agua = productos.find(p => p.nombre.includes('San Luis'))!;

    const pedido1 = await prisma.pedidos.create({
      data: {
        fecha: new Date('2025-06-01'),
        id_cliente: clientes[0].id,
        id_empleado: empleados[0].id,
        estado: 'facturado',
        numero_factura: 'F001-0001',
        fecha_factura: new Date('2025-06-01'),
        subtotal: 85,
        iva: 15.3,
        total: 100.3,
        stock_descontado: true,
        detalle_pedido: {
          create: [
            { id_producto: inca.id, cantidad: 10, precio_unitario: inca.precio }
          ]
        }
      }
    });
    pedidoFacturadoId = pedido1.id;

    const pedido2 = await prisma.pedidos.create({
      data: {
        fecha: new Date('2025-06-05'),
        id_cliente: clientes[1].id,
        id_empleado: empleados[1].id,
        estado: 'pendiente',
        stock_descontado: false,
        detalle_pedido: {
          create: [
            { id_producto: galletas.id, cantidad: 5, precio_unitario: galletas.precio }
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
        subtotal: 50,
        iva: 9,
        total: 59,
        stock_descontado: true,
        detalle_pedido: {
          create: [
            { id_producto: agua.id, cantidad: 20, precio_unitario: agua.precio }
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
  } else {
    const facturado = await prisma.pedidos.findFirst({ where: { estado: 'facturado' } });
    pedidoFacturadoId = facturado?.id ?? null;
  }

  // 9. Compras + detalle (nuevas tablas)
  const hayCompras = await prisma.compras.count();
  const backus = proveedores.find(p => p.nombre.includes('Backus'))!;
  const alicorp = proveedores.find(p => p.nombre.includes('Alicorp'))!;
  const incaKola = productos.find(p => p.nombre.includes('Inca Kola'))
    ?? await prisma.productos.findFirst({ where: { nombre: { contains: 'Inca Kola' } } });
  const lays = productos.find(p => p.nombre.includes("Lay"))
    ?? await prisma.productos.findFirst({ where: { nombre: { contains: "Lay" } } });
  const aceite = productos.find(p => p.nombre.includes('Primor'))
    ?? await prisma.productos.findFirst({ where: { nombre: { contains: 'Primor' } } });

  if (!hayCompras && incaKola && lays && aceite) {
    // Compra ya recibida → entrada de stock documentada
    const compraRecibida = await prisma.compras.create({
      data: {
        fecha: new Date('2025-05-20'),
        id_proveedor: backus.id,
        estado: 'recibida',
        total: 425,
        activo: true,
        detalle_compra: {
          create: [
            { id_producto: incaKola.id, cantidad: 50, precio_unitario: 8.5 }
          ]
        }
      }
    });

    await prisma.movimientos_stock.create({
      data: {
        id_producto: incaKola.id,
        tipo: 'entrada',
        cantidad: 50,
        stock_antes: 50,
        stock_despues: 100,
        motivo: `Entrada por compra #${compraRecibida.id} (seed)`,
        id_compra: compraRecibida.id
      }
    });

    // Compra pendiente (para probar POST /compras/:id/recibir)
    await prisma.compras.create({
      data: {
        fecha: new Date('2025-11-01'),
        id_proveedor: alicorp.id,
        estado: 'pendiente',
        total: 0,
        activo: true,
        detalle_compra: {
          create: [
            { id_producto: lays.id, cantidad: 40, precio_unitario: 3.8 },
            { id_producto: aceite.id, cantidad: 20, precio_unitario: 9.0 }
          ]
        }
      }
    });

    // Compra cancelada (historial / baja lógica)
    await prisma.compras.create({
      data: {
        fecha: new Date('2025-04-01'),
        id_proveedor: alicorp.id,
        estado: 'cancelada',
        total: 0,
        activo: false
      }
    });
  }

  // 10. Movimientos de stock demo (salida por pedido + ajuste)
  const hayMovimientos = await prisma.movimientos_stock.count();
  if (hayMovimientos < 2 && incaKola) {
    if (pedidoFacturadoId) {
      await prisma.movimientos_stock.create({
        data: {
          id_producto: incaKola.id,
          tipo: 'salida',
          cantidad: 10,
          stock_antes: 110,
          stock_despues: 100,
          motivo: `Salida por pedido #${pedidoFacturadoId} (seed)`,
          id_pedido: pedidoFacturadoId
        }
      });
    }

    if (lays) {
      await prisma.movimientos_stock.create({
        data: {
          id_producto: lays.id,
          tipo: 'ajuste',
          cantidad: 8,
          stock_antes: 20,
          stock_despues: 8,
          motivo: 'Ajuste de inventario (seed) – stock bajo mínimo'
        }
      });
    }
  }

  // 11. Auditoría de ejemplo
  const hayAuditoria = await prisma.auditoria.count();
  if (!hayAuditoria) {
    await prisma.auditoria.createMany({
      data: [
        {
          entidad: 'productos',
          id_registro: incaKola?.id ?? 1,
          accion: 'CREATE',
          usuario_id: admin.id,
          usuario_email: admin.email,
          datos_despues: JSON.stringify({ nombre: 'Inca Kola 2.25L', stock: 100 })
        },
        {
          entidad: 'compras',
          id_registro: 1,
          accion: 'ESTADO',
          usuario_id: admin.id,
          usuario_email: admin.email,
          datos_antes: JSON.stringify({ estado: 'pendiente' }),
          datos_despues: JSON.stringify({ estado: 'recibida', total: 425 })
        },
        {
          entidad: 'productos',
          id_registro: 0,
          accion: 'DELETE',
          usuario_id: admin.id,
          usuario_email: admin.email,
          datos_antes: JSON.stringify({ nombre: 'Snack Descontinuado', activo: true }),
          datos_despues: JSON.stringify({ activo: false })
        }
      ]
    });
  }

  console.log('✅ Datos cargados:');
  console.log('   - Argentina (CABA, Córdoba)');
  console.log('   - Productos con stock_minimo (Lay\'s bajo mínimo, yogur vencido, uno inactivo)');
  console.log('   - Compras: recibida + pendiente + cancelada');
  console.log('   - movimientos_stock: entrada / salida / ajuste');
  console.log('   - auditoria: CREATE / ESTADO / DELETE de ejemplo');
  console.log('   - Admin: emmanuel@test.com / password123');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
