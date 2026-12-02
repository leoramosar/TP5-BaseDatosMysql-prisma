import express from 'express';
import dotenv from 'dotenv';
import swaggerUi from 'swagger-ui-express';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { errorHandler } from './middlewares/errorHandler.js';
import proveedoresRoutes from './routes/proveedores.routes.js';
import categoriasRoutes from './routes/categorias.routes.js';
import productosRoutes from './routes/productos.routes.js';
import clientesRoutes from './routes/clientes.routes.js';
import empleadosRoutes from './routes/empleados.routes.js';
import pedidosRoutes from './routes/pedidos.routes.js';
import companiasRoutes from './routes/companias.routes.js';
import sucursalesRoutes from './routes/sucursales.routes.js';
import enviosRoutes from './routes/envios.routes.js';
import usuariosRoutes from './routes/usuarios.routes.js';
import paisesRoutes from './routes/paises.routes.js';
import localidadesRoutes from './routes/localidades.routes.js';
import comprasRoutes from './routes/compras.routes.js';
import auditoriaRoutes from './routes/auditoria.routes.js';
import movimientosRoutes from './routes/movimientos.routes.js';
import permisosRoutes from './routes/permisos.routes.js';
import { authMiddleware } from './middlewares/auth.middleware.js';
import { requireAdmin, requireStaff, requirePermiso } from './middlewares/roles.middleware.js';
import { seedPermisosSiFaltan } from './helpers/permisos.js';
import cors from 'cors';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const swaggerDocument = JSON.parse(
  readFileSync(join(__dirname, '../swagger.json'), 'utf8')
);

const app = express();
app.use(cors());
app.use(express.json());

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));

app.use('/usuarios', usuariosRoutes);

// Catálogo de permisos (ADMIN configura módulos)
app.use('/permisos', authMiddleware, permisosRoutes);

// Localidades: empleado las usa en Mi perfil (lectura)
app.use('/localidades', authMiddleware, localidadesRoutes);

// Módulos con permiso en DB (ADMIN siempre; EMPLOYEE según empleado_permisos)
app.use('/paises', authMiddleware, requirePermiso('paises'), paisesRoutes);
app.use('/categorias', authMiddleware, requirePermiso('categorias'), categoriasRoutes);
app.use('/productos', authMiddleware, requirePermiso('productos'), productosRoutes);
app.use('/clientes', authMiddleware, requirePermiso('clientes'), clientesRoutes);
app.use('/proveedores', authMiddleware, requirePermiso('proveedores'), proveedoresRoutes);
app.use('/companias', authMiddleware, requirePermiso('companias'), companiasRoutes);
// Sucursales: lectura para staff (retiro); escritura con permiso sucursales
app.use('/sucursales', authMiddleware, requireStaff, sucursalesRoutes);
app.use('/pedidos', authMiddleware, requirePermiso('pedidos'), pedidosRoutes);
app.use('/compras', authMiddleware, requirePermiso('compras'), comprasRoutes);
app.use('/envios', authMiddleware, requirePermiso('envios'), enviosRoutes);
app.use('/movimientos-stock', authMiddleware, requirePermiso('stock'), movimientosRoutes);
app.use('/auditoria', authMiddleware, requirePermiso('historial'), auditoriaRoutes);

// Empleados: mi-perfil para cualquier EMPLOYEE; gestión ADMIN (rutas internas)
app.use('/empleados', authMiddleware, requireStaff, empleadosRoutes);

app.use((req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada' });
});

app.use(errorHandler);

const PORT = process.env.PORT || 3000;
app.listen(PORT, async () => {
  try {
    await seedPermisosSiFaltan();
  } catch (e) {
    console.error('No se pudieron seedear permisos (¿falta db push?):', e);
  }
  console.log(`Servidor en http://localhost:${PORT}`);
});
