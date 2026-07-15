import { randomUUID } from 'crypto';
import { UserRole } from '../../src/generated/prisma/enums';
import { PrismaService } from '../../src/infrastructure/prisma/prisma.service';

const KEYCLOAK_URL = process.env.KEYCLOAK_URL ?? 'http://localhost:8081';
const REALM = process.env.KEYCLOAK_REALM ?? 'barbershop';
const CLIENT_ID = process.env.KEYCLOAK_CLIENT_ID ?? 'barbershop-web';
const TEST_USER = 'owner@demo.local';
const TEST_PASSWORD = 'owner-demo-123';

export interface ITestAuth {
  token: string;
  sub: string;
}

export async function fetchTestToken(): Promise<ITestAuth> {
  const response = await fetch(`${KEYCLOAK_URL}/realms/${REALM}/protocol/openid-connect/token`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'password',
      client_id: CLIENT_ID,
      username: TEST_USER,
      password: TEST_PASSWORD,
    }),
  });

  if (!response.ok) {
    throw new Error(`Keycloak token request failed: ${response.status}`);
  }

  const body = (await response.json()) as { access_token: string };
  const payload = JSON.parse(
    Buffer.from(body.access_token.split('.')[1] ?? '', 'base64url').toString(),
  ) as { sub: string };
  return { token: body.access_token, sub: payload.sub };
}

export interface ITestTenant {
  tenantId: string;
  profileId: string;
}

/** Cria tenant + perfil para o usuário de teste; remove resíduos de execuções anteriores. */
export async function setupTestTenant(
  prisma: PrismaService,
  sub: string,
  role: UserRole = UserRole.OWNER,
): Promise<ITestTenant> {
  await removeTestTenant(prisma, sub);

  const suffix = randomUUID().slice(0, 8);
  const tenant = await prisma.tenant.create({
    data: { name: `Tenant Teste ${suffix}`, slug: `tenant-teste-${suffix}` },
  });
  const profile = await prisma.userProfile.create({
    data: {
      tenantId: tenant.id,
      keycloakSub: sub,
      name: 'Usuário de Teste',
      email: TEST_USER,
      role,
    },
  });

  return { tenantId: tenant.id, profileId: profile.id };
}

/** Remove todos os dados do tenant vinculado ao usuário de teste. */
export async function removeTestTenant(prisma: PrismaService, sub: string): Promise<void> {
  const profile = await prisma.userProfile.findUnique({ where: { keycloakSub: sub } });
  if (!profile) {
    return;
  }
  const tenantId = profile.tenantId;
  await prisma.notificationOutbox.deleteMany({ where: { tenantId } });
  await prisma.auditLog.deleteMany({ where: { tenantId } });
  await prisma.appointment.deleteMany({ where: { tenantId } });
  await prisma.operationalScheduleProfessional.deleteMany({ where: { tenantId } });
  await prisma.operationalSchedule.deleteMany({ where: { tenantId } });
  await prisma.professionalUnit.deleteMany({ where: { tenantId } });
  await prisma.professionalService.deleteMany({ where: { tenantId } });
  await prisma.professional.deleteMany({ where: { tenantId } });
  await prisma.service.deleteMany({ where: { tenantId } });
  await prisma.customer.deleteMany({ where: { tenantId } });
  await prisma.unit.deleteMany({ where: { tenantId } });
  await prisma.userProfile.deleteMany({ where: { tenantId } });
  await prisma.tenant.delete({ where: { id: tenantId } });
}
