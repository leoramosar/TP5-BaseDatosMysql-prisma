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

/** Nombre visible del cliente: razón social o persona del user. */
export function nombreDisplayCliente(cli: any): string {
  if (!cli) return '';
  const razon = cli.razon_social != null ? String(cli.razon_social).trim() : '';
  if (razon) return razon;
  // legado: si el row viene con .nombre desde SQL crudo
  const legado = cli.nombre != null ? String(cli.nombre).trim() : '';
  if (legado) return legado;
  const user = cli.user;
  if (user) {
    const full = [user.nombre, user.apellido].filter(Boolean).join(' ').trim();
    if (full) return full;
  }
  if (cli.contacto_nombre) return String(cli.contacto_nombre);
  return cli.id != null ? `Cliente #${cli.id}` : '';
}

/** Cliente + contacto del user + `nombre` de display (compat front). */
export function mapCliente<T extends Record<string, any>>(cli: T | null) {
  if (!cli) return cli;
  const user = (cli as any).user || null;
  const contacto_nombre = user
    ? [user.nombre, user.apellido].filter(Boolean).join(' ')
    : null;
  const mapped = {
    ...cli,
    contacto_nombre,
    contacto_email: user?.email ?? null
  };
  return {
    ...mapped,
    /** Alias de display: razón social o persona */
    nombre: nombreDisplayCliente(mapped)
  };
}

export function mapClientes<T extends Record<string, any>>(rows: T[]) {
  return rows.map((r) => mapCliente(r));
}
