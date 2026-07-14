import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { fetchTestToken, removeTestTenant, setupTestTenant } from './helpers/auth-test.helper';

describe('Services (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let token: string;
  let sub: string;
  let tenantId: string;
  let serviceId: string;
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

    const professional = await prisma.professional.create({
      data: { tenantId, name: 'João Barbeiro' },
    });
    professionalId = professional.id;
  });

  afterAll(async () => {
    await removeTestTenant(prisma, sub);
    await app.close();
  });

  it('creates a service with duration and price', async () => {
    const response = await authed('post', '/api/v1/services')
      .send({ name: 'Corte Masculino', durationMinutes: 30, price: 55.5 })
      .expect(201);

    const body = response.body as { id: string; price: string; durationMinutes: number };
    serviceId = body.id;
    expect(body.price).toBe('55.5');
    expect(body.durationMinutes).toBe(30);
  });

  it('rejects invalid duration and price', async () => {
    await authed('post', '/api/v1/services')
      .send({ name: 'Inválido', durationMinutes: 2, price: 10 })
      .expect(400);
    await authed('post', '/api/v1/services')
      .send({ name: 'Inválido', durationMinutes: 30, price: 10.999 })
      .expect(400);
  });

  it('lists and searches services', async () => {
    await authed('post', '/api/v1/services')
      .send({ name: 'Barba Completa', durationMinutes: 20, price: 35 })
      .expect(201);

    const response = await authed('get', '/api/v1/services?search=barba').expect(200);
    const body = response.body as { total: number; items: { name: string }[] };

    expect(body.total).toBe(1);
    expect(body.items[0]?.name).toBe('Barba Completa');
  });

  it('assigns services to a professional', async () => {
    const response = await authed('put', `/api/v1/professionals/${professionalId}/services`)
      .send({ serviceIds: [serviceId] })
      .expect(200);

    const body = response.body as {
      services: { serviceId: string; serviceName: string; status: string }[];
    };
    expect(body.services).toHaveLength(1);
    expect(body.services[0]?.serviceName).toBe('Corte Masculino');
    expect(body.services[0]?.status).toBe('ACTIVE');
  });

  it('unassigns preserving link history', async () => {
    const response = await authed('put', `/api/v1/professionals/${professionalId}/services`)
      .send({ serviceIds: [] })
      .expect(200);

    const body = response.body as { services: { status: string }[] };
    expect(body.services).toHaveLength(1);
    expect(body.services[0]?.status).toBe('INACTIVE');
  });

  it('updates and deactivates a service preserving the record', async () => {
    await authed('patch', `/api/v1/services/${serviceId}`).send({ price: 60 }).expect(200);

    const response = await authed('post', `/api/v1/services/${serviceId}/deactivate`).expect(201);
    expect((response.body as { status: string }).status).toBe('INACTIVE');

    const record = await prisma.service.findUnique({ where: { id: serviceId } });
    expect(record?.price.toString()).toBe('60');
  });
});
