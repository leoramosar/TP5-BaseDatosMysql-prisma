import { prisma } from '../config/prisma.js';
import type { Prisma } from '../../generated/prisma/client.js';

type AuditInput = {
  entidad: string;
  id_registro: number;
  accion: 'CREATE' | 'UPDATE' | 'DELETE' | 'ESTADO' | 'STOCK';
  usuario_id?: number | null;
  usuario_email?: string | null;
  datos_antes?: unknown;
  datos_despues?: unknown;
};

export async function registrarAuditoria(input: AuditInput) {
  try {
    const data: Prisma.auditoriaUncheckedCreateInput = {
      entidad: input.entidad,
      id_registro: input.id_registro,
      accion: input.accion,
      usuario_id: input.usuario_id ?? null,
      usuario_email: input.usuario_email ?? null,
      datos_antes: input.datos_antes != null ? JSON.stringify(input.datos_antes) : null,
      datos_despues: input.datos_despues != null ? JSON.stringify(input.datos_despues) : null
    };

    await prisma.auditoria.create({ data });
  } catch (e) {
    // No romper la operación de negocio si falla el log
    console.error('No se pudo guardar auditoría:', e);
  }
}

export function userFromReq(req: any): {
  usuario_id?: number;
  usuario_email?: string;
  id_empleado?: number | null;
} {
  const u = req?.user;
  if (!u) return {};
  return {
    usuario_id: u.id != null ? Number(u.id) : undefined,
    usuario_email: u.email || undefined,
    id_empleado: u.id_empleado != null ? Number(u.id_empleado) : null
  };
}
