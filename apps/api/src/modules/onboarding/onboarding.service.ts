import { ConflictException, Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import type { IOnboardingResponse } from '@barbershop/contracts';
import { AuditAction, UserRole } from '../../generated/prisma/enums';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { IAuthenticatedUser } from '../auth/authenticated-user';
import { CreateOnboardingDto } from './dto/create-onboarding.dto';

function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '')
    .slice(0, 48);
}

/**
 * Onboarding é uma operação de sistema: ocorre antes de o usuário pertencer a um
 * tenant, por isso usa o client Prisma bruto (sem escopo de tenant) deliberadamente.
 */
@Injectable()
export class OnboardingService {
  constructor(private readonly prismaService: PrismaService) {}

  async createTenant(
    user: IAuthenticatedUser,
    dto: CreateOnboardingDto,
  ): Promise<IOnboardingResponse> {
    const existing = await this.prismaService.userProfile.findUnique({
      where: { keycloakSub: user.sub },
    });
    if (existing) {
      throw new ConflictException('User already belongs to a tenant');
    }

    const slug = `${slugify(dto.tenantName)}-${randomUUID().slice(0, 6)}`;

    const result = await this.prismaService.$transaction(async (tx) => {
      const tenant = await tx.tenant.create({
        data: { name: dto.tenantName, slug },
      });
      const unit = await tx.unit.create({
        data: { tenantId: tenant.id, name: dto.unitName },
      });
      const profile = await tx.userProfile.create({
        data: {
          tenantId: tenant.id,
          keycloakSub: user.sub,
          name: user.name ?? user.email ?? 'Owner',
          email: user.email ?? `${user.sub}@unknown.local`,
          role: UserRole.OWNER,
        },
      });
      await tx.auditLog.create({
        data: {
          tenantId: tenant.id,
          userId: profile.id,
          action: AuditAction.CREATE,
          entity: 'Tenant',
          entityId: tenant.id,
          changes: { data: { name: tenant.name, slug: tenant.slug, unitName: unit.name } },
        },
      });
      return { tenant, unit, profile };
    });

    return {
      tenant: {
        id: result.tenant.id,
        name: result.tenant.name,
        slug: result.tenant.slug,
      },
      unit: {
        id: result.unit.id,
        name: result.unit.name,
      },
      profile: {
        id: result.profile.id,
        role: result.profile.role,
      },
    };
  }
}
