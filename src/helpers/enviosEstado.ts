/** Orden lógico del flujo de envío (mayor = más avanzado / final). */
const ORDEN: Record<string, number> = {
  preparando: 1,
  en_camino: 2,
  entregado: 3,
  retirado: 3,
  cancelado: 4
};

const FINALES = new Set(['entregado', 'retirado', 'cancelado']);

/**
 * No permite retroceder ni salir de un estado final.
 * Ej: entregado -> en_camino = inválido.
 */
export function validarTransicionEstado(estadoActual: string, estadoNuevo: string | undefined | null) {
  if (!estadoNuevo || estadoNuevo === estadoActual) return;

  if (!ORDEN[estadoNuevo]) {
    throw Object.assign(new Error('Estado inválido'), { status: 400 });
  }

  if (FINALES.has(estadoActual) && estadoNuevo !== estadoActual) {
    throw Object.assign(
      new Error(`No se puede cambiar un envío ${estadoActual} a ${estadoNuevo}`),
      { status: 400 }
    );
  }

  if (ORDEN[estadoNuevo] < ORDEN[estadoActual]) {
    throw Object.assign(
      new Error(`No se puede volver de ${estadoActual} a ${estadoNuevo}`),
      { status: 400 }
    );
  }
}
