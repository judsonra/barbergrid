import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { AppointmentStatus } from '../src/generated/prisma/enums';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { fetchTestToken, removeTestTenant, setupTestTenant } from './helpers/auth-test.helper';

describe('Customer history (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let token: string;
  let sub: string;
  let tenantId: string;
  let customerId: string;

  const authed = (method: 'get', url: string) =>
    request(app.getHttpServer())[method](url).set('Authorization', `Bearer ${token}`);

  beforeAll(async () => {
    ({ token, sub } = await fetchTestToken());
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1', { exclude: ['health/live', 'health/ready'] });
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    );
    await app.init();

    prisma = app.get(PrismaService);
    ({ tenantId } = await setupTestTenant(prisma, sub));

    const unit = await prisma.unit.create({ data: { tenantId, name: 'Centro' } });
    const schedule = await prisma.operationalSchedule.create({
      data: { tenantId, unitId: unit.id, displayName: 'Cadeira 01', status: 'ACTIVE' },
    });
    const service = await prisma.service.create({
      data: { tenantId, name: 'Corte', durationMinutes: 30, price: 40 },
    });
    const customer = await prisma.customer.create({ data: { tenantId, name: 'Carlos' } });
    customerId = customer.id;

    // Dois atendimentos: um concluído (mais antigo) e um cancelado (mais recente).
    await prisma.appointment.create({
      data: {
        tenantId,
        unitId: unit.id,
        operationalScheduleId: schedule.id,
        customerId,
        serviceId: service.id,
        startAt: new Date('2026-07-10T13:00:00.000Z'),
        endAt: new Date('2026-07-10T13:30:00.000Z'),
        status: AppointmentStatus.COMPLETED,
      },
    });
    await prisma.appointment.create({
      data: {
        tenantId,
        unitId: unit.id,
        operationalScheduleId: schedule.id,
        customerId,
        serviceId: service.id,
        startAt: new Date('2026-07-15T13:00:00.000Z'),
        endAt: new Date('2026-07-15T13:30:00.000Z'),
        status: AppointmentStatus.CANCELED,
      },
    });
  });

  afterAll(async () => {
    await removeTestTenant(prisma, sub);
    await app.close();
  });

  it('retorna o histórico do cliente com concluídos e cancelados, mais recentes primeiro', async () => {
    const response = await authed('get', `/api/v1/customers/${customerId}/appointments`).expect(
      200,
    );
    const body = response.body as { status: string; startAt: string }[];

    expect(body).toHaveLength(2);
    expect(body[0]?.status).toBe('CANCELED');
    expect(body[0]?.startAt).toBe('2026-07-15T13:00:00.000Z');
    expect(body[1]?.status).toBe('COMPLETED');
  });

  it('404 para cliente inexistente', async () => {
    await authed(
      'get',
      '/api/v1/customers/00000000-0000-7000-8000-000000000000/appointments',
    ).expect(404);
  });
});
