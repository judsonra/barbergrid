import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { AppointmentStatus } from '../src/generated/prisma/enums';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { fetchTestToken, removeTestTenant, setupTestTenant } from './helpers/auth-test.helper';

interface IAvailabilityBody {
  windows: { startAt: string; endAt: string; professionalName: string }[];
  timeZone: string;
}

// 2026-07-15 é uma quarta-feira (weekday 3).
const WEDNESDAY = '2026-07-15';

describe('Availability (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let token: string;
  let sub: string;
  let tenantId: string;
  let unitId: string;
  let scheduleId: string;
  let professionalId: string;

  const authed = (method: 'get' | 'post' | 'delete', url: string) =>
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
    unitId = unit.id;
    const schedule = await prisma.operationalSchedule.create({
      data: { tenantId, unitId, displayName: 'Cadeira 01', status: 'ACTIVE' },
    });
    scheduleId = schedule.id;
    const professional = await prisma.professional.create({
      data: { tenantId, name: 'João' },
    });
    professionalId = professional.id;
  });

  afterAll(async () => {
    await removeTestTenant(prisma, sub);
    await app.close();
  });

  it('sem escala, não há janelas disponíveis', async () => {
    const response = await authed(
      'get',
      `/api/v1/operational-schedules/${scheduleId}/availability?date=${WEDNESDAY}`,
    ).expect(200);
    const body = response.body as IAvailabilityBody;
    expect(body.timeZone).toBe('America/Sao_Paulo');
    expect(body.windows).toHaveLength(0);
  });

  it('cria escala e calcula a janela em UTC (09:00-12:00 local = 12:00-15:00Z)', async () => {
    await authed('post', `/api/v1/operational-schedules/${scheduleId}/assignments`)
      .send({ professionalId, weekday: 3, startTime: '09:00', endTime: '12:00' })
      .expect(201);

    const response = await authed(
      'get',
      `/api/v1/operational-schedules/${scheduleId}/availability?date=${WEDNESDAY}`,
    ).expect(200);
    const body = response.body as IAvailabilityBody;

    expect(body.windows).toHaveLength(1);
    expect(body.windows[0]?.startAt).toBe('2026-07-15T12:00:00.000Z');
    expect(body.windows[0]?.endAt).toBe('2026-07-15T15:00:00.000Z');
    expect(body.windows[0]?.professionalName).toBe('João');
  });

  it('não retorna janela em outro dia da semana', async () => {
    // 2026-07-16 é quinta-feira (weekday 4), sem escala.
    const response = await authed(
      'get',
      `/api/v1/operational-schedules/${scheduleId}/availability?date=2026-07-16`,
    ).expect(200);
    expect((response.body as IAvailabilityBody).windows).toHaveLength(0);
  });

  it('subtrai um bloqueio do meio da janela, gerando dois sub-intervalos', async () => {
    // Bloqueio 10:00-11:00 local = 13:00-14:00Z.
    const block = await authed('post', `/api/v1/operational-schedules/${scheduleId}/blocks`)
      .send({
        startAt: '2026-07-15T13:00:00.000Z',
        endAt: '2026-07-15T14:00:00.000Z',
        reason: 'Manutenção',
      })
      .expect(201);

    const response = await authed(
      'get',
      `/api/v1/operational-schedules/${scheduleId}/availability?date=${WEDNESDAY}`,
    ).expect(200);
    const body = response.body as IAvailabilityBody;

    expect(body.windows).toHaveLength(2);
    expect(body.windows[0]?.startAt).toBe('2026-07-15T12:00:00.000Z');
    expect(body.windows[0]?.endAt).toBe('2026-07-15T13:00:00.000Z');
    expect(body.windows[1]?.startAt).toBe('2026-07-15T14:00:00.000Z');
    expect(body.windows[1]?.endAt).toBe('2026-07-15T15:00:00.000Z');

    await authed(
      'delete',
      `/api/v1/operational-schedules/${scheduleId}/blocks/${(block.body as { id: string }).id}`,
    ).expect(204);
  });

  it('subtrai um agendamento ativo da janela', async () => {
    const customer = await prisma.customer.create({ data: { tenantId, name: 'Cliente' } });
    const service = await prisma.service.create({
      data: { tenantId, name: 'Corte', durationMinutes: 60, price: 50 },
    });
    // Agendamento 11:00-12:00 local = 14:00-15:00Z.
    const appointment = await prisma.appointment.create({
      data: {
        tenantId,
        unitId,
        operationalScheduleId: scheduleId,
        customerId: customer.id,
        serviceId: service.id,
        startAt: new Date('2026-07-15T14:00:00.000Z'),
        endAt: new Date('2026-07-15T15:00:00.000Z'),
        status: AppointmentStatus.SCHEDULED,
      },
    });

    const response = await authed(
      'get',
      `/api/v1/operational-schedules/${scheduleId}/availability?date=${WEDNESDAY}`,
    ).expect(200);
    const body = response.body as IAvailabilityBody;

    expect(body.windows).toHaveLength(1);
    expect(body.windows[0]?.startAt).toBe('2026-07-15T12:00:00.000Z');
    expect(body.windows[0]?.endAt).toBe('2026-07-15T14:00:00.000Z');

    await prisma.appointment.delete({ where: { id: appointment.id } });
  });

  it('rejeita data em formato inválido', async () => {
    await authed(
      'get',
      `/api/v1/operational-schedules/${scheduleId}/availability?date=15-07-2026`,
    ).expect(400);
  });

  it('divide a janela em slots pela duração do serviço (30 min → 6 slots em 3h)', async () => {
    // A escala do dia é 12:00-15:00Z (3h). Serviço de 30 min → 6 slots.
    const service = await prisma.service.create({
      data: { tenantId, name: 'Corte 30', durationMinutes: 30, price: 40 },
    });

    const response = await authed(
      'get',
      `/api/v1/operational-schedules/${scheduleId}/slots?date=${WEDNESDAY}&serviceId=${service.id}`,
    ).expect(200);
    const body = response.body as { slots: { startAt: string; endAt: string }[] };

    expect(body.slots).toHaveLength(6);
    expect(body.slots[0]?.startAt).toBe('2026-07-15T12:00:00.000Z');
    expect(body.slots[0]?.endAt).toBe('2026-07-15T12:30:00.000Z');
    expect(body.slots[5]?.startAt).toBe('2026-07-15T14:30:00.000Z');
  });
});
