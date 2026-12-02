import { prisma } from '../config/prisma.js';
import type { Request, Response } from 'express';
import bcrypt from 'bcrypt';
import { generartoken, esAdmin, esStaff } from '../helpers/autenticacion.js';
import { registrarAuditoria, userFromReq } from '../helpers/auditoria.js';

const userPublicSelect = {
  id: true,
  nombre: true,
  apellido: true,
  email: true,
  rol: true,
  account_status: true,
  id_cliente: true,
  id_empleado: true,
  activo: true,
  createdAt: true,
  updatedAt: true,
  clientes: {
    select: {
      id: true,
      nombre: true,
      cuit: true,
      telefono: true,
      email: true,
      direccion: true,
      id_localidad: true,
      approval_status: true,
      activo: true,
      localidad: { select: { id: true, nombre: true, id_pais: true } }
    }
  },
  empleados: {
    select: {
      id: true,
      nombre: true,
      apellido: true,
      puesto: true,
      alta_rrhh: true,
      perfil_completo: true,
      activo: true
    }
  }
} as const;

class UsersController {
  /** Registro simple → GUEST pending (ADMIN decide luego: cliente o empleado) */
  async register(req: Request, res: Response) {
    try {
      const { nombre, apellido, email, password } = req.body;
      const ape = String(apellido || '').trim();

      const existeUsuario = await prisma.user.findUnique({ where: { email } });
      if (existeUsuario) {
        return res.status(400).json({ error: 'El email ya se encuentra registrado' });
      }

      const passwordHash = await bcrypt.hash(password, 10);

      // Borrador de cliente (persona: sin razón social; vive en users).
      const result = await prisma.$transaction(async (tx) => {
        const cliente = await tx.clientes.create({
          data: {
            razon_social: '',
            email,
            approval_status: 'pending',
            activo: true
          }
        });

        const usuario = await tx.user.create({
          data: {
            nombre,
            apellido: ape,
            email,
            password: passwordHash,
            rol: 'GUEST',
            account_status: 'pending',
            id_cliente: cliente.id,
            activo: true
          },
          select: userPublicSelect
        });

        return { usuario, cliente };
      });

      return res.status(201).json({
        mensaje:
          'Usuario creado como GUEST. Un ADMIN debe aprobarte como CUSTOMER (cliente) o EMPLOYEE (empleado).',
        usuario: result.usuario
      });
    } catch (err) {
      if (err instanceof Error) {
        return res.status(500).json({ error: err.message });
      }
      return res.status(500).json({ error: 'Error interno del servidor' });
    }
  }

  async login(req: Request, res: Response) {
    try {
      const { email, password } = req.body;

      const usuario = await prisma.user.findUnique({
        where: { email },
        select: {
          id: true,
          nombre: true,
          email: true,
          password: true,
          rol: true,
          account_status: true,
          id_cliente: true,
          id_empleado: true,
          activo: true,
          apellido: true,
          empleados: { select: { alta_rrhh: true, perfil_completo: true } }
        }
      });

      if (!usuario) {
        return res.status(401).json({ error: 'Credenciales inválidas' });
      }

      if (!usuario.activo) {
        return res.status(403).json({ error: 'Usuario inactivo' });
      }

      if (usuario.account_status === 'rejected') {
        return res.status(403).json({ error: 'Tu solicitud fue rechazada. Contactá a la distribuidora.' });
      }

      if (usuario.account_status === 'suspended') {
        return res.status(403).json({ error: 'Cuenta suspendida' });
      }

      const passwordValido = await bcrypt.compare(password, usuario.password!);
      if (!passwordValido) {
        return res.status(401).json({ error: 'Credenciales inválidas' });
      }

      const alta_rrhh = usuario.empleados?.alta_rrhh === true;

      let permisos: string[] = [];
      if (usuario.rol === 'ADMIN') {
        const { MODULOS_MENU } = await import('../helpers/permisos.js');
        permisos = MODULOS_MENU.map((m) => m.codigo);
      } else if (usuario.id_empleado) {
        const { permisosDeEmpleado } = await import('../helpers/permisos.js');
        permisos = await permisosDeEmpleado(usuario.id_empleado);
      }

      const token = generartoken({
        id: usuario.id,
        email: usuario.email!,
        rol: usuario.rol,
        account_status: usuario.account_status,
        id_cliente: usuario.id_cliente,
        id_empleado: usuario.id_empleado,
        alta_rrhh
      });

      return res.status(200).json({
        mensaje:
          usuario.account_status === 'pending'
            ? 'Login ok. Cuenta pendiente de aprobación.'
            : usuario.rol === 'EMPLOYEE' && !alta_rrhh
              ? 'Login ok. Esperá que el ADMIN te asigne módulos/permisos.'
              : 'Login exitoso',
        token,
        usuario: {
          id: usuario.id,
          nombre: usuario.nombre,
          apellido: usuario.apellido,
          email: usuario.email,
          rol: usuario.rol,
          account_status: usuario.account_status,
          id_cliente: usuario.id_cliente,
          id_empleado: usuario.id_empleado,
          alta_rrhh,
          perfil_completo: usuario.empleados?.perfil_completo === true,
          permisos
        }
      });
    } catch (err) {
      if (err instanceof Error) {
        return res.status(500).json({ error: err.message });
      }
      return res.status(500).json({ error: 'Error interno del servidor' });
    }
  }

  async me(req: Request, res: Response) {
    try {
      const usuario = await prisma.user.findUnique({
        where: { id: Number(req.user!.id) },
        select: userPublicSelect
      });
      if (!usuario) return res.status(404).json({ error: 'Usuario no encontrado' });

      let permisos: string[] = [];
      if (usuario.rol === 'ADMIN') {
        const { MODULOS_MENU } = await import('../helpers/permisos.js');
        permisos = MODULOS_MENU.map((m) => m.codigo);
      } else if (usuario.id_empleado) {
        const { permisosDeEmpleado } = await import('../helpers/permisos.js');
        permisos = await permisosDeEmpleado(usuario.id_empleado);
      }

      const perfilClienteOk =
        !!usuario.clientes?.direccion && usuario.clientes?.id_localidad != null;

      return res.json({
        ...usuario,
        alta_rrhh: usuario.empleados?.alta_rrhh === true,
        perfil_completo:
          usuario.rol === 'CUSTOMER'
            ? perfilClienteOk
            : usuario.empleados?.perfil_completo === true,
        permisos
      });
    } catch (err) {
      if (err instanceof Error) return res.status(500).json({ error: err.message });
      return res.status(500).json({ error: 'Error interno del servidor' });
    }
  }

  /** CUSTOMER completa dirección / localidad / teléfono (datos de entrega) */
  async putMiCliente(req: Request, res: Response) {
    try {
      if (req.user?.rol !== 'CUSTOMER' || !req.user.id_cliente) {
        return res.status(403).json({ error: 'Solo clientes pueden completar estos datos' });
      }

      const direccion = String(req.body.direccion || '').trim();
      const telefono = String(req.body.telefono || '').trim() || null;
      const cuit = String(req.body.cuit || '').trim() || null;
      const razon_social =
        req.body.razon_social !== undefined
          ? String(req.body.razon_social || '').trim()
          : undefined;
      const id_localidad =
        req.body.id_localidad != null && req.body.id_localidad !== ''
          ? Number(req.body.id_localidad)
          : null;

      if (!direccion) {
        return res.status(400).json({ error: 'direccion es obligatoria' });
      }
      if (!id_localidad) {
        return res.status(400).json({ error: 'id_localidad es obligatorio' });
      }

      const loc = await prisma.localidad.findUnique({ where: { id: id_localidad } });
      if (!loc) return res.status(400).json({ error: 'Localidad inválida' });

      const cliente = await prisma.clientes.update({
        where: { id: Number(req.user.id_cliente) },
        data: {
          direccion,
          id_localidad,
          telefono,
          ...(cuit ? { cuit } : {}),
          ...(razon_social !== undefined ? { razon_social } : {})
        },
        include: {
          localidad: { include: { pais: true } },
          user: { select: { nombre: true, apellido: true, email: true } }
        }
      });

      return res.json({
        mensaje: 'Datos de entrega guardados',
        cliente
      });
    } catch (err) {
      if (err instanceof Error) return res.status(500).json({ error: err.message });
      return res.status(500).json({ error: 'Error interno del servidor' });
    }
  }

  async getAll(req: Request, res: Response) {
    try {
      if (!esStaff(req.user?.rol)) {
        return res.status(403).json({ error: 'Solo personal interno' });
      }

      const where: any = {};
      if (req.query.account_status) where.account_status = String(req.query.account_status);
      if (req.query.rol) where.rol = String(req.query.rol);

      const usuarios = await prisma.user.findMany({
        where,
        select: userPublicSelect,
        orderBy: { id: 'asc' }
      });
      return res.json(usuarios);
    } catch (err) {
      if (err instanceof Error) return res.status(500).json({ error: err.message });
      return res.status(500).json({ error: 'Error interno del servidor' });
    }
  }

  async getPending(req: Request, res: Response) {
    try {
      const pendientes = await prisma.user.findMany({
        where: { account_status: 'pending', rol: 'GUEST' },
        select: userPublicSelect,
        orderBy: { createdAt: 'desc' }
      });
      return res.json(pendientes);
    } catch (err) {
      if (err instanceof Error) return res.status(500).json({ error: err.message });
      return res.status(500).json({ error: 'Error interno del servidor' });
    }
  }

  async getOne(req: Request, res: Response) {
    try {
      const id = Number(req.params.id);
      if (!esStaff(req.user?.rol) && req.user?.id !== id) {
        return res.status(403).json({ error: 'No tenés permiso' });
      }

      const usuario = await prisma.user.findUnique({
        where: { id },
        select: userPublicSelect
      });
      if (!usuario) return res.status(404).json({ error: 'Usuario no encontrado' });
      return res.json(usuario);
    } catch (err) {
      if (err instanceof Error) return res.status(500).json({ error: err.message });
      return res.status(500).json({ error: 'Error interno del servidor' });
    }
  }

  /** ADMIN aprueba registro → CUSTOMER approved */
  async aprobarCliente(req: Request, res: Response) {
    try {
      const id = Number(req.params.id);
      const usuario = await prisma.user.findUnique({
        where: { id },
        include: { clientes: true }
      });

      if (!usuario) return res.status(404).json({ error: 'Usuario no encontrado' });
      if (!usuario.id_cliente || !usuario.clientes) {
        return res.status(400).json({ error: 'Este usuario no tiene cliente asociado para aprobar' });
      }
      if (usuario.rol === 'EMPLOYEE' || usuario.rol === 'ADMIN') {
        return res.status(400).json({ error: 'No se puede aprobar como cliente a personal interno' });
      }

      const updated = await prisma.$transaction(async (tx) => {
        await tx.clientes.update({
          where: { id: usuario.id_cliente! },
          data: {
            approval_status: 'approved',
            activo: true
          }
        });
        return await tx.user.update({
          where: { id },
          data: {
            rol: 'CUSTOMER',
            account_status: 'approved',
            activo: true
          },
          select: userPublicSelect
        });
      });

      await registrarAuditoria({
        entidad: 'users',
        id_registro: id,
        accion: 'ESTADO',
        ...userFromReq(req),
        datos_antes: { rol: usuario.rol, account_status: usuario.account_status },
        datos_despues: { rol: 'CUSTOMER', account_status: 'approved' }
      });

      return res.json({
        mensaje: 'Cliente aprobado. Ya puede comprar (rol CUSTOMER).',
        usuario: updated
      });
    } catch (err) {
      if (err instanceof Error) return res.status(500).json({ error: err.message });
      return res.status(500).json({ error: 'Error interno del servidor' });
    }
  }

  /** ADMIN rechaza solicitud */
  async rechazar(req: Request, res: Response) {
    try {
      const id = Number(req.params.id);
      const motivo = req.body?.motivo || 'Solicitud rechazada';
      const usuario = await prisma.user.findUnique({ where: { id } });
      if (!usuario) return res.status(404).json({ error: 'Usuario no encontrado' });
      if (usuario.rol === 'ADMIN') {
        return res.status(400).json({ error: 'No se puede rechazar un ADMIN' });
      }

      const updated = await prisma.$transaction(async (tx) => {
        if (usuario.id_cliente) {
          await tx.clientes.update({
            where: { id: usuario.id_cliente },
            data: { approval_status: 'rejected', activo: false }
          });
        }
        return await tx.user.update({
          where: { id },
          data: { account_status: 'rejected', activo: false },
          select: userPublicSelect
        });
      });

      await registrarAuditoria({
        entidad: 'users',
        id_registro: id,
        accion: 'ESTADO',
        ...userFromReq(req),
        datos_antes: { account_status: usuario.account_status },
        datos_despues: { account_status: 'rejected', motivo }
      });

      return res.json({ mensaje: 'Solicitud rechazada', usuario: updated });
    } catch (err) {
      if (err instanceof Error) return res.status(500).json({ error: err.message });
      return res.status(500).json({ error: 'Error interno del servidor' });
    }
  }

  /**
   * ADMIN aprueba GUEST como EMPLOYEE.
   * Crea el empleado automáticamente (id auto) y vincula el user.
   * Luego el ADMIN completa RRHH en /empleados y el empleado sus datos personales.
   */
  async aprobarEmpleado(req: Request, res: Response) {
    try {
      const id = Number(req.params.id);
      const usuario = await prisma.user.findUnique({ where: { id } });
      if (!usuario) return res.status(404).json({ error: 'Usuario no encontrado' });

      if (usuario.id_empleado) {
        return res.status(400).json({ error: 'Este usuario ya está vinculado a un empleado' });
      }
      if (usuario.rol === 'ADMIN') {
        return res.status(400).json({ error: 'No se puede convertir un ADMIN' });
      }

      const hoy = new Date();
      hoy.setHours(0, 0, 0, 0);

      const updated = await prisma.$transaction(async (tx) => {
        if (usuario.id_cliente) {
          await tx.clientes.update({
            where: { id: usuario.id_cliente },
            data: { activo: false, approval_status: 'rejected' }
          });
        }

        // Nombre/apellido viven en users; acá solo ficha RRHH pendiente
        const empleado = await tx.empleados.create({
          data: {
            puesto: 'Pendiente',
            salario: 0,
            fecha_ingreso: hoy,
            fecha_nacimiento: null,
            tipo_contrato: 'efectivo',
            alta_rrhh: false,
            perfil_completo: false,
            activo: true
          }
        });

        return await tx.user.update({
          where: { id },
          data: {
            id_empleado: empleado.id,
            id_cliente: null,
            rol: 'EMPLOYEE',
            account_status: 'approved',
            activo: true
          },
          select: userPublicSelect
        });
      });

      await registrarAuditoria({
        entidad: 'users',
        id_registro: id,
        accion: 'ESTADO',
        ...userFromReq(req),
        datos_antes: { rol: usuario.rol },
        datos_despues: { rol: 'EMPLOYEE', id_empleado: updated.id_empleado }
      });

      return res.json({
        mensaje:
          'Aprobado como EMPLOYEE. Completá contrato/salario/rol en Empleados (altas nuevas). El empleado completará sus datos personales en Mi perfil.',
        usuario: updated
      });
    } catch (err) {
      if (err instanceof Error) return res.status(500).json({ error: err.message });
      return res.status(500).json({ error: 'Error interno del servidor' });
    }
  }
}

export default new UsersController();
