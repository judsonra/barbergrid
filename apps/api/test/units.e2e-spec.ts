import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { UserRole } from '../src/generated/prisma/enums';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { fetchTestToken, removeTestTenant, setupTestTenant } from './helpers/auth-test.helper';

describe('Units (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let token: string;
  let sub: string;
  let unitId: string;

  const authed = (method: 'get' | 'post' | 'patch', url: string) =>
    request(app.getHttpServer())[method](url).set('Authorization', `Bearer ${token}`);

  beforeAll(async () => {
    ({ token, sub } = await fetchTestToken());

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
    await setupTestTenant(prisma, sub, UserRole.OWNER);
  });

  afterAll(async () => {
    await removeTestTenant(prisma, sub);
    await app.close();
  });

  it('rejects access without token', async () => {
    await request(app.getHttpServer()).get('/api/v1/units').expect(401);
  });

  it('creates a unit as OWNER', async () => {
    const response = await authed('post', '/api/v1/units')
      .send({ name: 'Unidade Centro', address: 'Rua A, 100', phone: '11999990000' })
      .expect(201);

    const body = response.body as { id: string; status: string; name: string };
    unitId = body.id;
    expect(body.name).toBe('Unidade Centro');
    expect(body.status).toBe('ACTIVE');
  });

  it('rejects invalid payload', async () => {
    await authed('post', '/api/v1/units').send({ name: 'U' }).expect(400);
  });

  it('lists units with pagination', async () => {
    await authed('post', '/api/v1/units').send({ name: 'Unidade Bairro' }).expect(201);

    const response = await authed('get', '/api/v1/units?page=1&pageSize=1').expect(200);
    const body = response.body as { items: unknown[]; total: number; pageSize: number };

    expect(body.total).toBe(2);
    expect(body.items).toHaveLength(1);
    expect(body.pageSize).toBe(1);
  });

  it('filters units by search term', async () => {
    const response = await authed('get', '/api/v1/units?search=centro').expect(200);
    const body = response.body as { items: { name: string }[]; total: number };

    expect(body.total).toBe(1);
    expect(body.items[0]?.name).toBe('Unidade Centro');
  });

  it('sorts units by name descending', async () => {
    const response = await authed('get', '/api/v1/units?sortBy=name&sortOrder=desc').expect(200);
    const body = response.body as { items: { name: string }[] };

    expect(body.items[0]?.name).toBe('Unidade Centro');
    expect(body.items[1]?.name).toBe('Unidade Bairro');
  });

  it('ignores an invalid sort field falling back to default', async () => {
    await authed('get', '/api/v1/units?sortBy=address').expect(200);
  });

  it('rejects an invalid sort order with standardized error body', async () => {
    const response = await authed('get', '/api/v1/units?sortOrder=sideways').expect(400);
    const body = response.body as {
      statusCode: number;
      message: string[];
      error: string;
      requestId?: string;
      path: string;
    };

    expect(body.statusCode).toBe(400);
    expect(body.path).toContain('/api/v1/units');
    expect(typeof body.requestId).toBe('string');
    expect(JSON.stringify(body)).not.toContain('stack');
  });

  it('gets a unit by id and updates it', async () => {
    await authed('get', `/api/v1/units/${unitId}`).expect(200);

    const response = await authed('patch', `/api/v1/units/${unitId}`)
      .send({ phone: '11888887777' })
      .expect(200);

    expect((response.body as { phone: string }).phone).toBe('11888887777');
  });

  it('returns 404 for unit of another tenant', async () => {
    const otherTenant = await prisma.tenant.create({
      data: { name: 'Outro Tenant', slug: `outro-${Date.now()}` },
    });
    const foreignUnit = await prisma.unit.create({
      data: { tenantId: otherTenant.id, name: 'Unidade Alheia' },
    });

    await authed('get', `/api/v1/units/${foreignUnit.id}`).expect(404);

    await prisma.unit.delete({ where: { id: foreignUnit.id } });
    await prisma.tenant.delete({ where: { id: otherTenant.id } });
  });

  it('deactivates a unit preserving the record', async () => {
    const response = await authed('post', `/api/v1/units/${unitId}/deactivate`).expect(201);
    expect((response.body as { status: string }).status).toBe('INACTIVE');

    const stillThere = await prisma.unit.findUnique({ where: { id: unitId } });
    expect(stillThere).not.toBeNull();

    const reactivated = await authed('post', `/api/v1/units/${unitId}/activate`).expect(201);
    expect((reactivated.body as { status: string }).status).toBe('ACTIVE');
  });

  it('blocks creation for RECEPTIONIST role', async () => {
    await prisma.userProfile.updateMany({
      where: { keycloakSub: sub },
      data: { role: UserRole.RECEPTIONIST },
    });

    await authed('post', '/api/v1/units').send({ name: 'Unidade Proibida' }).expect(403);
    await authed('get', '/api/v1/units').expect(200);

    await prisma.userProfile.updateMany({
      where: { keycloakSub: sub },
      data: { role: UserRole.OWNER },
    });
  });
});
