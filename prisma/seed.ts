import { PrismaClient } from '../generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';
import 'dotenv/config';
import bcrypt from 'bcrypt';

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL as string
});
const prisma = new PrismaClient({ adapter });

/** Vacía todo y reinicia secuencias (ids vuelven a 1, 2, 3…). */
async function wipeAndResetIds() {
  // TRUNCATE + RESTART IDENTITY: deleteMany solo borra filas y deja el contador alto
  await prisma.$executeRawUnsafe(`
    TRUNCATE TABLE
      movimientos_stock,
      auditoria,
      detalle_compra,
      compras,
      detalle_pedido,
      envios,
      pedidos,
      empleado_permisos,
      users,
      productos,
      companias_envios,
      sucursales,
      empleados,
      clientes,
      proveedores,
      categorias,
      localidad,
      pais,
      permisos
    RESTART IDENTITY CASCADE
  `);
}

async function main() {
  console.log('🧹 Limpiando base y reiniciando IDs...');
  await wipeAndResetIds();

  console.log('🌱 Cargando seed limpio (Argentina)...');

  const MODULOS = [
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
  ];

  for (const m of MODULOS) {
    await prisma.permisos.create({
      data: {
        codigo: m.codigo,
        nombre: m.nombre,
        ruta_menu: m.ruta_menu,
        orden: m.orden,
        descripcion: `Acceso al módulo ${m.nombre}`,
        activo: true
      }
    });
  }
  console.log('   Permisos de módulos:', MODULOS.length);

  const argentina = await prisma.pais.create({
    data: { nombre: 'Argentina' }
  });

  const caba = await prisma.localidad.create({
    data: { nombre: 'CABA', id_pais: argentina.id }
  });

  const cordoba = await prisma.localidad.create({
    data: { nombre: 'Córdoba', id_pais: argentina.id }
  });

  await prisma.sucursales.create({
    data: {
      nombre: 'Depósito Central CABA',
      direccion: 'Av. San Juan 1500, CABA',
      telefono: '1145550100',
      email: 'deposito@distribuidora.com.ar',
      horario: 'Lun–Vie 9 a 18 hs',
      id_localidad: caba.id,
      es_principal: true
    }
  });

  await prisma.sucursales.create({
    data: {
      nombre: 'Sucursal Córdoba',
      direccion: 'Av. Colón 500, Córdoba',
      telefono: '3514002000',
      email: 'cordoba@distribuidora.com.ar',
      horario: 'Lun–Vie 9 a 17 hs',
      id_localidad: cordoba.id,
      es_principal: false
    }
  });

  await prisma.categorias.createMany({
    data: [
      { nombre: 'Bebidas', descripcion: 'Gaseosas, aguas y jugos' },
      { nombre: 'Snacks', descripcion: 'Galletitas y snacks' },
      { nombre: 'Almacén', descripcion: 'Aceites, arroz y abarrotes' }
    ]
  });

  const quilmes = await prisma.proveedores.create({
    data: {
      nombre: 'Cervecería Quilmes',
      cuit: '30500003192',
      telefono: '1145076000',
      email: 'ventas@quilmes.com.ar',
      direccion: 'Av. Corrientes 455, CABA',
      id_localidad: caba.id
    }
  });

  const arcor = await prisma.proveedores.create({
    data: {
      nombre: 'Arcor',
      cuit: '30500006876',
      telefono: '1143155000',
      email: 'contacto@arcor.com',
      direccion: 'Maipú 1210, CABA',
      id_localidad: caba.id
    }
  });

  const molinos = await prisma.proveedores.create({
    data: {
      nombre: 'Molinos Río de la Plata',
      cuit: '30500007333',
      telefono: '43441000',
      email: 'info@molinos.com.ar',
      direccion: 'Av. Paseo Colón 746, CABA',
      id_localidad: caba.id
    }
  });

  const cliente1 = await prisma.clientes.create({
    data: {
      razon_social: 'Coto Digital Palermo',
      cuit: '30546670982',
      telefono: '08102662686',
      email: 'compras@coto.com.ar',
      direccion: 'Av. Córdoba 3200, Palermo',
      id_localidad: caba.id,
      approval_status: 'approved'
    }
  });

  const cliente2 = await prisma.clientes.create({
    data: {
      razon_social: 'Almacén Don Carlos',
      cuit: '20333444556',
      telefono: '3514223344',
      email: 'doncarlos@almacen.com.ar',
      direccion: 'Av. Colón 850, Córdoba',
      id_localidad: cordoba.id,
      approval_status: 'approved'
    }
  });

  // Persona física: razón social vacía (display = user.nombre + apellido)
  const clientePending = await prisma.clientes.create({
    data: {
      razon_social: '',
      cuit: '27333444550',
      telefono: '1144556677',
      email: 'guest@kiosco.com.ar',
      direccion: 'Av. Rivadavia 5000, CABA',
      id_localidad: caba.id,
      approval_status: 'pending'
    }
  });

  // Nombre/apellido viven en users; acá solo ficha laboral
  const emp1 = await prisma.empleados.create({
    data: {
      puesto: 'Vendedor',
      salario: 850000,
      fecha_ingreso: new Date('2023-03-01'),
      fecha_nacimiento: new Date('1995-05-10'),
      tipo_contrato: 'efectivo',
      id_localidad: caba.id,
      alta_rrhh: true,
      perfil_completo: true
    }
  });

  const emp2 = await prisma.empleados.create({
    data: {
      puesto: 'Administrativa',
      salario: 920000,
      fecha_ingreso: new Date('2022-08-15'),
      fecha_nacimiento: new Date('1998-11-20'),
      tipo_contrato: 'contratado',
      id_localidad: caba.id,
      alta_rrhh: true,
      perfil_completo: true
    }
  });

  const correo = await prisma.companias_envios.create({
    data: {
      nombre: 'Correo Argentino',
      telefono: '08105555555',
      costo_base: 2500,
      id_localidad: caba.id
    }
  });

  await prisma.companias_envios.create({
    data: {
      nombre: 'Andreani',
      telefono: '08101220333',
      costo_base: 3200,
      id_localidad: caba.id
    }
  });

  const categorias = await prisma.categorias.findMany();
  const findCat = (nombre: string) => categorias.find(c => c.nombre === nombre)!.id;

  const quilmesProd = await prisma.productos.create({
    data: {
      nombre: 'Cerveza Quilmes 1L',
      precio: 1800,
      stock: 100,
      stock_minimo: 20,
      id_categoria: findCat('Bebidas'),
      id_proveedor: quilmes.id,
      caducidad: true,
      fecha_vencimiento: new Date('2027-01-01')
    }
  });

  const agua = await prisma.productos.create({
    data: {
      nombre: 'Agua Villavicencio 1.5L',
      precio: 950,
      stock: 200,
      stock_minimo: 50,
      id_categoria: findCat('Bebidas'),
      id_proveedor: quilmes.id,
      caducidad: true,
      fecha_vencimiento: new Date('2026-12-01')
    }
  });

  const oreo = await prisma.productos.create({
    data: {
      nombre: 'Galletitas Oreo',
      precio: 1200,
      stock: 150,
      stock_minimo: 30,
      id_categoria: findCat('Snacks'),
      id_proveedor: arcor.id,
      caducidad: true,
      fecha_vencimiento: new Date('2026-08-01')
    }
  });

  const lays = await prisma.productos.create({
    data: {
      nombre: "Papas Lay's Clásicas",
      precio: 2100,
      stock: 8,
      stock_minimo: 15,
      id_categoria: findCat('Snacks'),
      id_proveedor: arcor.id,
      caducidad: true,
      fecha_vencimiento: new Date('2026-09-01')
    }
  });

  const aceite = await prisma.productos.create({
    data: {
      nombre: 'Aceite Cocinero 900ml',
      precio: 3200,
      stock: 60,
      stock_minimo: 10,
      id_categoria: findCat('Almacén'),
      id_proveedor: molinos.id,
      caducidad: true,
      fecha_vencimiento: new Date('2027-03-01')
    }
  });

  await prisma.productos.create({
    data: {
      nombre: 'Heladera Comercial',
      precio: 890000,
      stock: 5,
      stock_minimo: 1,
      id_categoria: findCat('Almacén'),
      id_proveedor: molinos.id,
      tiene_serie: true,
      caducidad: false
    }
  });

  await prisma.productos.create({
    data: {
      nombre: 'Yogur Demo Vencido',
      precio: 800,
      stock: 12,
      stock_minimo: 5,
      id_categoria: findCat('Almacén'),
      id_proveedor: arcor.id,
      caducidad: true,
      fecha_vencimiento: new Date('2024-01-01')
    }
  });

  await prisma.productos.create({
    data: {
      nombre: 'Snack Descontinuado',
      precio: 500,
      stock: 0,
      stock_minimo: 0,
      id_categoria: findCat('Snacks'),
      id_proveedor: arcor.id,
      activo: false
    }
  });

  const passwordHash = await bcrypt.hash('password123', 10);
  const admin = await prisma.user.create({
    data: {
      nombre: 'Emmanuel',
      apellido: 'Admin',
      email: 'emmanuel@test.com',
      password: passwordHash,
      rol: 'ADMIN',
      account_status: 'approved',
      activo: true
    }
  });

  await prisma.user.create({
    data: {
      nombre: 'Juan',
      apellido: 'Pérez',
      email: 'juan.vendedor@distribuidora.com.ar',
      password: passwordHash,
      rol: 'EMPLOYEE',
      account_status: 'approved',
      id_empleado: emp1.id,
      activo: true
    }
  });

  // Juan (vendedor): solo módulos de ventas
  const permisosVendedor = await prisma.permisos.findMany({
    where: { codigo: { in: ['productos', 'clientes', 'pedidos', 'envios'] } }
  });
  await prisma.empleado_permisos.createMany({
    data: permisosVendedor.map((p) => ({
      id_empleado: emp1.id,
      id_permiso: p.id
    }))
  });

  await prisma.user.create({
    data: {
      nombre: 'Coto',
      apellido: 'Digital',
      email: 'compras@coto.com.ar',
      password: passwordHash,
      rol: 'CUSTOMER',
      account_status: 'approved',
      id_cliente: cliente1.id,
      activo: true
    }
  });

  await prisma.user.create({
    data: {
      nombre: 'Kiosco',
      apellido: 'Nuevo Sur',
      email: 'guest@kiosco.com.ar',
      password: passwordHash,
      rol: 'GUEST',
      account_status: 'pending',
      id_cliente: clientePending.id,
      activo: true
    }
  });

  const pedido1 = await prisma.pedidos.create({
    data: {
      fecha: new Date('2025-06-01'),
      id_cliente: cliente1.id,
      id_empleado: emp1.id,
      estado: 'facturado',
      numero_factura: 'A-0001-00000001',
      fecha_factura: new Date('2025-06-01'),
      subtotal: 18000,
      iva: 3780,
      total: 21780,
      stock_descontado: true,
      detalle_pedido: {
        create: [{ id_producto: quilmesProd.id, cantidad: 10, precio_unitario: quilmesProd.precio }]
      }
    }
  });

  const pedido2 = await prisma.pedidos.create({
    data: {
      fecha: new Date('2025-06-05'),
      id_cliente: cliente2.id,
      id_empleado: emp2.id,
      estado: 'pendiente',
      detalle_pedido: {
        create: [{ id_producto: oreo.id, cantidad: 5, precio_unitario: oreo.precio }]
      }
    }
  });

  await prisma.pedidos.create({
    data: {
      fecha: new Date('2025-07-10'),
      id_cliente: cliente1.id,
      id_empleado: emp1.id,
      estado: 'facturado',
      numero_factura: 'A-0001-00000002',
      fecha_factura: new Date('2025-07-10'),
      subtotal: 19000,
      iva: 3990,
      total: 22990,
      stock_descontado: true,
      detalle_pedido: {
        create: [{ id_producto: agua.id, cantidad: 20, precio_unitario: agua.precio }]
      }
    }
  });

  await prisma.envios.create({
    data: {
      id_pedido: pedido1.id,
      id_compania: correo.id,
      direccion: 'Av. Córdoba 3200, Palermo',
      id_localidad: caba.id,
      fecha_envio: new Date('2025-06-02'),
      tipo_envio: 'despacho',
      estado: 'entregado'
    }
  });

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

  // id_empleado en compras se agrega tras db push del schema nuevo
  const compraRecibida = await prisma.compras.create({
    data: {
      fecha: new Date('2025-05-20'),
      id_proveedor: quilmes.id,
      estado: 'recibida',
      total: 90000,
      detalle_compra: {
        create: [{ id_producto: quilmesProd.id, cantidad: 50, precio_unitario: 1800 }]
      }
    }
  });

  await prisma.compras.create({
    data: {
      fecha: new Date('2025-11-01'),
      id_proveedor: arcor.id,
      estado: 'pendiente',
      detalle_compra: {
        create: [
          { id_producto: lays.id, cantidad: 40, precio_unitario: 1800 },
          { id_producto: aceite.id, cantidad: 20, precio_unitario: 2800 }
        ]
      }
    }
  });

  await prisma.compras.create({
    data: {
      fecha: new Date('2025-04-01'),
      id_proveedor: molinos.id,
      estado: 'cancelada',
      activo: false
    }
  });

  await prisma.movimientos_stock.createMany({
    data: [
      {
        id_producto: quilmesProd.id,
        tipo: 'entrada',
        cantidad: 50,
        stock_antes: 50,
        stock_despues: 100,
        motivo: `Entrada por compra #${compraRecibida.id}`,
        id_compra: compraRecibida.id
      },
      {
        id_producto: quilmesProd.id,
        tipo: 'salida',
        cantidad: 10,
        stock_antes: 110,
        stock_despues: 100,
        motivo: `Salida por pedido #${pedido1.id}`,
        id_pedido: pedido1.id
      },
      {
        id_producto: lays.id,
        tipo: 'ajuste',
        cantidad: 8,
        stock_antes: 20,
        stock_despues: 8,
        motivo: 'Ajuste de inventario – stock bajo mínimo'
      }
    ]
  });

  await prisma.auditoria.createMany({
    data: [
      {
        entidad: 'productos',
        id_registro: quilmesProd.id,
        accion: 'CREATE',
        usuario_id: admin.id,
        usuario_email: admin.email,
        datos_despues: JSON.stringify({ nombre: quilmesProd.nombre, stock: 100 })
      },
      {
        entidad: 'compras',
        id_registro: compraRecibida.id,
        accion: 'ESTADO',
        usuario_id: admin.id,
        usuario_email: admin.email,
        datos_antes: JSON.stringify({ estado: 'pendiente' }),
        datos_despues: JSON.stringify({ estado: 'recibida', total: 90000 })
      },
      {
        entidad: 'companias_envios',
        id_registro: correo.id,
        accion: 'CREATE',
        usuario_id: admin.id,
        usuario_email: admin.email,
        datos_despues: JSON.stringify({ nombre: 'Correo Argentino' })
      }
    ]
  });

  const counts = await Promise.all([
    prisma.pedidos.count(),
    prisma.empleados.count(),
    prisma.clientes.count(),
    prisma.productos.count(),
    prisma.envios.count(),
    prisma.user.count(),
    prisma.sucursales.count()
  ]);
  const [nPed, nEmp, nCli, nProd, nEnv, nUser, nSuc] = counts;
  const lastPed = await prisma.pedidos.findFirst({ orderBy: { id: 'desc' }, select: { id: true } });
  const lastEmp = await prisma.empleados.findFirst({ orderBy: { id: 'desc' }, select: { id: true } });
  const lastUser = await prisma.user.findFirst({ orderBy: { id: 'desc' }, select: { id: true } });

  console.log('✅ Seed limpio OK (solo Argentina)');
  console.log(`   IDs reiniciados → pedidos 1..${lastPed?.id} (${nPed}), empleados 1..${lastEmp?.id} (${nEmp}), users 1..${lastUser?.id} (${nUser})`);
  console.log(`   También: clientes=${nCli}, productos=${nProd}, envíos=${nEnv}, sucursales=${nSuc}`);
  console.log('   Envíos: Correo Argentino + Andreani');
  console.log('   Permisos DB: 14 módulos; Juan → productos, clientes, pedidos, envios');
  console.log('   Users demo (password123):');
  console.log('     ADMIN     emmanuel@test.com');
  console.log('     EMPLOYEE  juan.vendedor@distribuidora.com.ar');
  console.log('     CUSTOMER  compras@coto.com.ar');
  console.log('     GUEST     guest@kiosco.com.ar (pending approval)');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
