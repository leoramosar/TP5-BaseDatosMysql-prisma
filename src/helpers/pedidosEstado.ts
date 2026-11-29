const ORDEN: Record<string, number> = {
  pendiente: 1,
  confirmado: 2,
  facturado: 3,
  cancelado: 4
};

const FINALES = new Set(['facturado', 'cancelado']);

/** Transiciones válidas de pedido (no retroceder / no salir de final). */
export function validarTransicionPedido(estadoActual: string, estadoNuevo: string | undefined | null) {
  if (!estadoNuevo || estadoNuevo === estadoActual) return;

  if (!ORDEN[estadoNuevo]) {
    throw Object.assign(new Error('Estado de pedido inválido'), { status: 400 });
  }

  if (FINALES.has(estadoActual) && estadoNuevo !== estadoActual) {
    throw Object.assign(
      new Error(`No se puede cambiar un pedido ${estadoActual} a ${estadoNuevo}`),
      { status: 400 }
    );
  }

  // cancelado solo desde pendiente o confirmado
  if (estadoNuevo === 'cancelado') {
    if (!['pendiente', 'confirmado'].includes(estadoActual)) {
      throw Object.assign(new Error('Solo se puede cancelar un pedido pendiente o confirmado'), { status: 400 });
    }
    return;
  }

  if (ORDEN[estadoNuevo] < ORDEN[estadoActual]) {
    throw Object.assign(
      new Error(`No se puede volver de ${estadoActual} a ${estadoNuevo}`),
      { status: 400 }
    );
  }

  // solo avanzar de a un paso (salvo cancelado ya contemplado)
  if (estadoNuevo === 'facturado' && !['confirmado', 'pendiente'].includes(estadoActual)) {
    throw Object.assign(new Error('Para facturar el pedido debe estar pendiente o confirmado'), { status: 400 });
  }
}
