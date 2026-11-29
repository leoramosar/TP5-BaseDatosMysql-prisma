/** Validaciones reutilizables (CUIT flexible + email). */

export function esEmailValido(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/** Acepta CUIT AR (xx-xxxxxxxx-x) o RUC/numérico de 8-13 dígitos. */
export function esCuitValido(cuit: string) {
  const limpio = String(cuit).trim();
  if (!limpio) return false;
  if (/^\d{2}-\d{8}-\d$/.test(limpio)) return true;
  if (/^\d{8,13}$/.test(limpio.replace(/-/g, ''))) return true;
  return false;
}
