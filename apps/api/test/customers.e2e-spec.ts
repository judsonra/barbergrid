import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { fetchTestToken, removeTestTenant, setupTestTenant } from './helpers/auth-test.helper';

describe('Customers (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let token: string;
  let sub: string;
  let tenantId: string;
  let customerId: string;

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
    ({ tenantId } = await setupTestTenant(prisma, sub));

    await prisma.customer.createMany({
      data: [
        {
          tenantId,
          name: 'Carlos Silva',
          phone: '11999991111',
          email: 'carlos@exemplo.com',
        },
        { tenantId, name: 'Ana Souza', phone: '11888882222', email: 'ana@exemplo.com' },
      ],
    });
  });

  afterAll(async () => {
    await removeTestTenant(prisma, sub);
    await app.close();
  });

  it('creates a customer', async () => {
    const response = await authed('post', '/api/v1/customers')
      .send({ name: 'Bruno Costa', phone: '11777773333', email: 'bruno@exemplo.com' })
      .expect(201);

    customerId = (response.body as { id: string }).id;
  });

  it('searches by name', async () => {
    const response = await authed('get', '/api/v1/customers?search=carlos').expect(200);
    const body = response.body as { total: number; items: { name: string }[] };

    expect(body.total).toBe(1);
    expect(body.items[0]?.name).toBe('Carlos Silva');
  });

  it('searches by phone', async () => {
    const response = await authed('get', '/api/v1/customers?search=11888882222').expect(200);
    const body = response.body as { total: number; items: { name: string }[] };

    expect(body.total).toBe(1);
    expect(body.items[0]?.name).toBe('Ana Souza');
  });

  it('searches by email', async () => {
    const response = await authed('get', '/api/v1/customers?search=bruno@exemplo').expect(200);
    const body = response.body as { total: number; items: { name: string }[] };

    expect(body.total).toBe(1);
    expect(body.items[0]?.name).toBe('Bruno Costa');
  });

  it('search does not leak customers from another tenant', async () => {
    const otherTenant = await prisma.tenant.create({
      data: { name: 'Outro Tenant', slug: `outro-cust-${Date.now()}` },
    });
    const foreign = await prisma.customer.create({
      data: { tenantId: otherTenant.id, name: 'Carlos Estrangeiro' },
    });

    const response = await authed('get', '/api/v1/customers?search=carlos').expect(200);
    expect((response.body as { total: number }).total).toBe(1);

    await prisma.customer.delete({ where: { id: foreign.id } });
    await prisma.tenant.delete({ where: { id: otherTenant.id } });
  });

  it('updates a customer', async () => {
    const response = await authed('patch', `/api/v1/customers/${customerId}`)
      .send({ notes: 'Prefere máquina 2' })
      .expect(200);

    expect((response.body as { notes: string }).notes).toBe('Prefere máquina 2');
  });
});
