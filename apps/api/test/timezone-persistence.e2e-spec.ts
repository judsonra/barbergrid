import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { fetchTestToken, removeTestTenant, setupTestTenant } from './helpers/auth-test.helper';

// 2026-07-15 é quarta-feira. Escala 09:00-12:00 local (America/Sao_Paulo, UTC-3).
const DATE = '2026-07-15';

describe('Timezone e persistência UTC (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let token: string;
  let sub: string;
  let tenantId: string;
  let scheduleId: string;
  let serviceId: string;
  let customerId: string;

  const authed = (method: 'get' | 'post', url: string) =>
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
    scheduleId = schedule.id;
    const professional = await prisma.professional.create({ data: { tenantId, name: 'João' } });
    const service = await prisma.service.create({
      data: { tenantId, name: 'Corte', durationMinutes: 30, price: 40 },
    });
    serviceId = service.id;
    const customer = await prisma.customer.create({ data: { tenantId, name: 'Cliente' } });
    customerId = customer.id;
    await prisma.operationalScheduleProfessional.create({
      data: {
        tenantId,
        operationalScheduleId: scheduleId,
        professionalId: professional.id,
        weekday: 3,
        startTime: new Date(Date.UTC(1970, 0, 1, 9, 0)),
        endTime: new Date(Date.UTC(1970, 0, 1, 12, 0)),
      },
    });
  });

  afterAll(async () => {
    await removeTestTenant(prisma, sub);
    await app.close();
  });

  it('slot de 09:00 local é exposto como 12:00Z pela API', async () => {
    const response = await authed(
      'get',
      `/api/v1/operational-schedules/${scheduleId}/slots?date=${DATE}&serviceId=${serviceId}`,
    ).expect(200);
    const slots = (response.body as { slots: { startAt: string }[] }).slots;
    expect(slots[0]?.startAt).toBe('2026-07-15T12:00:00.000Z');
  });

  it('agendamento persiste em UTC no banco e o round-trip preserva o instante', async () => {
    const created = await authed('post', '/api/v1/appointments')
      .send({
        operationalScheduleId: scheduleId,
        serviceId,
        customerId,
        startAt: '2026-07-15T12:00:00.000Z',
      })
      .expect(201);
    const id = (created.body as { id: string }).id;

    // API retorna UTC.
    expect((created.body as { startAt: string }).startAt).toBe('2026-07-15T12:00:00.000Z');

    // Banco: o timestamptz armazenado corresponde a 12:00Z e a 09:00 local em São Paulo.
    const rows = await prisma.$queryRaw<{ utc: string; local: string }[]>`
      SELECT to_char(start_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI') AS utc,
             to_char(start_at AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM-DD"T"HH24:MI') AS local
      FROM appointments WHERE id = ${id}`;

    expect(rows[0]?.utc).toBe('2026-07-15T12:00');
    expect(rows[0]?.local).toBe('2026-07-15T09:00');

    // Round-trip pela API preserva o instante UTC.
    const fetched = await authed('get', `/api/v1/appointments/${id}`).expect(200);
    expect((fetched.body as { startAt: string }).startAt).toBe('2026-07-15T12:00:00.000Z');
  });
});
