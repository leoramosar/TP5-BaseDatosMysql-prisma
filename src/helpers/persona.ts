import { calcularEdad } from './edad.js';

/** Aplana nombre/apellido/edad desde users (y calcula edad si hay nacimiento). */
export function mapEmpleado<T extends Record<string, any>>(emp: T | null) {
  if (!emp) return emp;
  const user = emp.user || null;
  const fechaNac = emp.fecha_nacimiento;
  return {
    ...emp,
    nombre: user?.nombre ?? '',
    apellido: user?.apellido ?? '',
    email: user?.email ?? null,
    edad: fechaNac ? calcularEdad(fechaNac) : null
  };
}

export function mapEmpleados<T extends Record<string, any>>(rows: T[]) {
  return rows.map((r) => mapEmpleado(r));
}

/** Cliente + contacto del user vinculado. */
export function mapCliente<T extends Record<string, any>>(cli: T | null) {
  if (!cli) return cli;
  const user = (cli as any).user || null;
  return {
    ...cli,
    contacto_nombre: user ? [user.nombre, user.apellido].filter(Boolean).join(' ') : null,
    contacto_email: user?.email ?? null
  };
}

export function mapClientes<T extends Record<string, any>>(rows: T[]) {
  return rows.map((r) => mapCliente(r));
}
