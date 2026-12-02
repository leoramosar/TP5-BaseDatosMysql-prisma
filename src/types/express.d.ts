export type JwtUser = {
  id: number;
  email: string;
  rol: string;
  account_status?: string;
  id_cliente?: number | null;
  id_empleado?: number | null;
  /** true cuando ADMIN ya completó alta RRHH / permisos */
  alta_rrhh?: boolean;
};

declare global {
  namespace Express {
    interface Request {
      user?: JwtUser;
    }
  }
}

export {};
