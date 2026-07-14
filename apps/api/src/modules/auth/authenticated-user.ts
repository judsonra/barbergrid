import type { Request } from 'express';
import type { UserRole } from '../../generated/prisma/enums';

export interface IAuthenticatedUser {
  sub: string;
  email?: string | undefined;
  name?: string | undefined;
  roles: string[];
  profile: {
    id: string;
    tenantId: string;
    name: string;
    email: string;
    role: UserRole;
  } | null;
}

/** Requisição HTTP com o usuário autenticado anexado pelo JwtAuthGuard. */
export interface IRequestWithUser extends Request {
  user?: IAuthenticatedUser;
}
