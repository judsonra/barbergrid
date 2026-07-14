import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';

const KEYCLOAK_URL = process.env.KEYCLOAK_URL ?? 'http://localhost:8081';
const REALM = process.env.KEYCLOAK_REALM ?? 'barbershop';
const CLIENT_ID = process.env.KEYCLOAK_CLIENT_ID ?? 'barbershop-web';
const TEST_USER = 'owner@demo.local';
const TEST_PASSWORD = 'owner-demo-123';

async function fetchAccessToken(): Promise<{ token: string; sub: string }> {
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

describe('Onboarding (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let token: string;
  let sub: string;

  const removeTestData = async (): Promise<void> => {
    const profile = await prisma.userProfile.findUnique({ where: { keycloakSub: sub } });
    if (!profile) {
      return;
    }
    await prisma.unit.deleteMany({ where: { tenantId: profile.tenantId } });
    await prisma.userProfile.deleteMany({ where: { tenantId: profile.tenantId } });
    await prisma.tenant.delete({ where: { id: profile.tenantId } });
  };

  beforeAll(async () => {
    ({ token, sub } = await fetchAccessToken());

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1', { exclude: ['health/live', 'health/ready'] });
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    );
    await app.init();

    prisma = app.get(PrismaService);
    await removeTestData();
  });

  afterAll(async () => {
    await removeTestData();
    await app.close();
  });

  it('rejects onboarding without authentication', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/onboarding')
      .send({ tenantName: 'Barbearia X', unitName: 'Centro' })
      .expect(401);
  });

  it('rejects invalid payload', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/onboarding')
      .set('Authorization', `Bearer ${token}`)
      .send({ tenantName: 'B' })
      .expect(400);
  });

  it('creates tenant, first unit and OWNER profile', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/onboarding')
      .set('Authorization', `Bearer ${token}`)
      .send({ tenantName: 'Barbearia Demo', unitName: 'Unidade Centro' })
      .expect(201);

    const body = response.body as {
      tenant: { id: string; slug: string };
      unit: { name: string };
      profile: { role: string };
    };
    expect(body.tenant.slug).toMatch(/^barbearia-demo-/);
    expect(body.unit.name).toBe('Unidade Centro');
    expect(body.profile.role).toBe('OWNER');

    const me = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect((me.body as { profile: { tenantId: string } }).profile.tenantId).toBe(body.tenant.id);
  });

  it('rejects a second onboarding for the same user', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/onboarding')
      .set('Authorization', `Bearer ${token}`)
      .send({ tenantName: 'Outra Barbearia', unitName: 'Outra Unidade' })
      .expect(409);
  });
});
