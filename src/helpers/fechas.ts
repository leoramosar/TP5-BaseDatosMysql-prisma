/** Convierte "YYYY-MM-DD" o ISO a Date. Evita que Prisma tire 500. */
export function toDateOrNull(value: any): Date | null {
  if (value === undefined || value === null || value === '') return null;
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) {
      throw Object.assign(new Error('fecha inválida'), { status: 400 });
    }
    return value;
  }

  const s = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    return new Date(s + 'T00:00:00.000Z');
  }

  const d = new Date(s);
  if (Number.isNaN(d.getTime())) {
    throw Object.assign(new Error('fecha inválida'), { status: 400 });
  }
  return d;
}

export function toDateRequired(value: any, mensaje = 'fecha inválida'): Date {
  const d = toDateOrNull(value);
  if (!d) throw Object.assign(new Error(mensaje), { status: 400 });
  return d;
}
