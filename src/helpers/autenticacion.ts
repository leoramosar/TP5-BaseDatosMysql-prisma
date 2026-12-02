import jsonwebtoken from 'jsonwebtoken';
import 'dotenv/config';
import type { JwtUser } from '../types/express.js';

export function generartoken(payload: JwtUser) {
  return jsonwebtoken.sign(
    {
      id: payload.id,
      email: payload.email,
      rol: payload.rol,
      account_status: payload.account_status,
      id_cliente: payload.id_cliente ?? null,
      id_empleado: payload.id_empleado ?? null,
      alta_rrhh: payload.alta_rrhh === true
    },
    process.env.JWT_TOKEN_SECRET as string,
    { expiresIn: '8h' }
  );
}

/** EMPLOYEE operativo solo si ADMIN ya le asignó alta/permisos */
export function empleadoConPermisos(user?: JwtUser) {
  return user?.rol === 'EMPLOYEE' && user.alta_rrhh === true;
}

export function esStaff(rol?: string) {
  return rol === 'ADMIN' || rol === 'EMPLOYEE';
}

export function esAdmin(rol?: string) {
  return rol === 'ADMIN';
}

export function esCustomerAprobado(user?: JwtUser) {
  return (
    user?.rol === 'CUSTOMER' &&
    user?.account_status === 'approved' &&
    user?.id_cliente != null
  );
}
