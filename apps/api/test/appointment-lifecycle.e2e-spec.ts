import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { fetchTestToken, removeTestTenant, setupTestTenant } from './helpers/auth-test.helper';

describe('Appointments — ciclo de vida e reagendamento (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let token: string;
  let sub: string;
  let tenantId: string;
  let scheduleId: string;
  let customerId: string;
  let serviceId: string;

  const authed = (method: 'get' | 'post' | 'patch', url: string) =>
    request(app.getHttpServer())[method](url).set('Authorization', `Bearer ${token}`);

  interface IApptBody {
    id: string;
    status: string;
    startAt: string;
    endAt: string;
  }
  const body = (response: { body: unknown }): IApptBody => response.body as IApptBody;

  const book = (startAt: string) =>
    authed('post', '/api/v1/appointments').send({
      operationalScheduleId: scheduleId,
      customerId,
      serviceId,
      startAt,
    });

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
    const customer = await prisma.customer.create({ data: { tenantId, name: 'Cliente' } });
    customerId = customer.id;
    const service = await prisma.service.create({
      data: { tenantId, name: 'Corte', durationMinutes: 30, price: 40 },
    });
    serviceId = service.id;
    // Escala quarta 09:00-17:00 local = 12:00-20:00Z.
    await prisma.operationalScheduleProfessional.create({
      data: {
        tenantId,
        operationalScheduleId: scheduleId,
        professionalId: professional.id,
        weekday: 3,
        startTime: new Date(Date.UTC(1970, 0, 1, 9, 0)),
        endTime: new Date(Date.UTC(1970, 0, 1, 17, 0)),
      },
    });
  });

  afterAll(async () => {
    await removeTestTenant(prisma, sub);
    await app.close();
  });

  it('percorre o fluxo feliz: SCHEDULED → CONFIRMED → IN_PROGRESS → COMPLETED', async () => {
    const id = body(await book('2026-07-15T12:00:00.000Z').expect(201)).id;

    expect(
      body(await authed('post', `/api/v1/appointments/${id}/confirm`).expect(201)).status,
    ).toBe('CONFIRMED');
    expect(body(await authed('post', `/api/v1/appointments/${id}/start`).expect(201)).status).toBe(
      'IN_PROGRESS',
    );
    expect(
      body(await authed('post', `/api/v1/appointments/${id}/complete`).expect(201)).status,
    ).toBe('COMPLETED');
  });

  it('rejeita transição inválida (COMPLETED não pode ser confirmado)', async () => {
    const id = body(await book('2026-07-15T12:30:00.000Z').expect(201)).id;
    await authed('post', `/api/v1/appointments/${id}/start`).expect(201);
    await authed('post', `/api/v1/appointments/${id}/complete`).expect(201);

    const response = await authed('post', `/api/v1/appointments/${id}/confirm`).expect(409);
    expect((response.body as { message: string }).message).toContain('Transição inválida');
  });

  it('cancela um agendamento e libera o horário para nova reserva', async () => {
    const slot = '2026-07-15T13:00:00.000Z';
    const id = body(await book(slot).expect(201)).id;

    // horário ocupado
    await book(slot).expect(409);

    await authed('post', `/api/v1/appointments/${id}/cancel`).expect(201);

    // após cancelar, o horário volta a ser reservável
    await book(slot).expect(201);
  });

  it('reagenda para outro horário livre', async () => {
    const id = body(await book('2026-07-15T14:00:00.000Z').expect(201)).id;

    const rescheduled = body(
      await authed('patch', `/api/v1/appointments/${id}/reschedule`)
        .send({ startAt: '2026-07-15T15:00:00.000Z' })
        .expect(200),
    );

    expect(rescheduled.id).toBe(id);
    expect(rescheduled.startAt).toBe('2026-07-15T15:00:00.000Z');
    expect(rescheduled.endAt).toBe('2026-07-15T15:30:00.000Z');
  });

  it('não reagenda para um horário já ocupado', async () => {
    const a = body(await book('2026-07-15T16:00:00.000Z').expect(201)).id;
    await book('2026-07-15T16:30:00.000Z').expect(201);

    await authed('patch', `/api/v1/appointments/${a}/reschedule`)
      .send({ startAt: '2026-07-15T16:30:00.000Z' })
      .expect(409);
  });

  it('lista agendamentos do dia por período', async () => {
    const response = await authed(
      'get',
      '/api/v1/appointments?from=2026-07-15T00:00:00.000Z&to=2026-07-16T00:00:00.000Z',
    ).expect(200);
    const body = response.body as unknown[];
    expect(body.length).toBeGreaterThanOrEqual(1);
  });
});
