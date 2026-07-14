import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { fetchTestToken, removeTestTenant, setupTestTenant } from './helpers/auth-test.helper';

interface IProfessionalBody {
  id: string;
  name: string;
  status: string;
  units: { unitId: string; unitName: string; status: string }[];
}

describe('Professionals (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let token: string;
  let sub: string;
  let tenantId: string;
  let unitAId: string;
  let unitBId: string;
  let professionalId: string;

  const authed = (method: 'get' | 'post' | 'patch' | 'put', url: string) =>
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
    ({ tenantId } = await setupTestTenant(prisma, sub));

    const unitA = await prisma.unit.create({ data: { tenantId, name: 'Unidade Centro' } });
    const unitB = await prisma.unit.create({ data: { tenantId, name: 'Unidade Shopping' } });
    unitAId = unitA.id;
    unitBId = unitB.id;
  });

  afterAll(async () => {
    await removeTestTenant(prisma, sub);
    await app.close();
  });

  it('creates a professional', async () => {
    const response = await authed('post', '/api/v1/professionals')
      .send({ name: 'João Barbeiro', email: 'joao@demo.local' })
      .expect(201);

    const body = response.body as IProfessionalBody;
    professionalId = body.id;
    expect(body.status).toBe('ACTIVE');
    expect(body.units).toHaveLength(0);
  });

  it('links the professional to multiple units', async () => {
    const response = await authed('put', `/api/v1/professionals/${professionalId}/units`)
      .send({ unitIds: [unitAId, unitBId] })
      .expect(200);

    const body = response.body as IProfessionalBody;
    expect(body.units).toHaveLength(2);
    expect(body.units.every((link) => link.status === 'ACTIVE')).toBe(true);
  });

  it('deactivates removed links preserving history', async () => {
    const response = await authed('put', `/api/v1/professionals/${professionalId}/units`)
      .send({ unitIds: [unitAId] })
      .expect(200);

    const body = response.body as IProfessionalBody;
    const active = body.units.filter((link) => link.status === 'ACTIVE');
    const inactive = body.units.filter((link) => link.status === 'INACTIVE');

    expect(active).toHaveLength(1);
    expect(active[0]?.unitId).toBe(unitAId);
    expect(inactive).toHaveLength(1);
    expect(inactive[0]?.unitId).toBe(unitBId);
  });

  it('reactivates a previously removed link', async () => {
    const response = await authed('put', `/api/v1/professionals/${professionalId}/units`)
      .send({ unitIds: [unitAId, unitBId] })
      .expect(200);

    const body = response.body as IProfessionalBody;
    expect(body.units.filter((link) => link.status === 'ACTIVE')).toHaveLength(2);
  });

  it('rejects linking to a nonexistent unit', async () => {
    await authed('put', `/api/v1/professionals/${professionalId}/units`)
      .send({ unitIds: ['00000000-0000-7000-8000-000000000000'] })
      .expect(404);
  });

  it('filters professionals by unit', async () => {
    await authed('post', '/api/v1/professionals').send({ name: 'Maria Barbeira' }).expect(201);

    const response = await authed('get', `/api/v1/professionals?unitId=${unitAId}`).expect(200);
    const body = response.body as { items: IProfessionalBody[]; total: number };

    expect(body.total).toBe(1);
    expect(body.items[0]?.name).toBe('João Barbeiro');
  });

  it('updates and deactivates a professional preserving the record', async () => {
    await authed('patch', `/api/v1/professionals/${professionalId}`)
      .send({ phone: '11777776666' })
      .expect(200);

    const response = await authed(
      'post',
      `/api/v1/professionals/${professionalId}/deactivate`,
    ).expect(201);
    expect((response.body as IProfessionalBody).status).toBe('INACTIVE');

    const record = await prisma.professional.findUnique({ where: { id: professionalId } });
    expect(record).not.toBeNull();
  });
});
