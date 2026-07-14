import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { TenantContextService } from '../../infrastructure/tenant-context/tenant-context.service';
import { IAuthenticatedUser, IRequestWithUser } from './authenticated-user';
import { KeycloakJwtService } from './keycloak-jwt.service';
import { IS_PUBLIC_KEY } from './public.decorator';

/**
 * Guard global: valida o Bearer token do Keycloak, anexa o usuário à requisição
 * e define o tenant do contexto a partir do perfil local (nunca do frontend).
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly keycloakJwtService: KeycloakJwtService,
    private readonly prismaService: PrismaService,
    private readonly tenantContext: TenantContextService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<IRequestWithUser>();
    const token = this.extractBearerToken(request);
    const payload = await this.keycloakJwtService.verify(token);

    if (!payload.sub) {
      throw new UnauthorizedException('Token has no subject');
    }

    // Acesso via client bruto: a resolução do perfil ocorre antes do tenant existir no contexto.
    const profile = await this.prismaService.userProfile.findUnique({
      where: { keycloakSub: payload.sub },
    });

    const user: IAuthenticatedUser = {
      sub: payload.sub,
      email: payload.email,
      name: payload.name ?? payload.preferred_username,
      roles: payload.realm_access?.roles ?? [],
      profile: profile
        ? {
            id: profile.id,
            tenantId: profile.tenantId,
            name: profile.name,
            email: profile.email,
            role: profile.role,
          }
        : null,
    };

    request.user = user;

    if (profile) {
      this.tenantContext.setTenant(profile.tenantId, profile.id);
    }

    return true;
  }

  private extractBearerToken(request: IRequestWithUser): string {
    const header = request.headers.authorization;
    if (!header?.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing bearer token');
    }
    return header.slice('Bearer '.length);
  }
}
