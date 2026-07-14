import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { fetchTestToken, removeTestTenant, setupTestTenant } from './helpers/auth-test.helper';

describe('Appointments — reserva e conflito (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let token: string;
  let sub: string;
  let tenantId: string;
  let unitId: string;
  let scheduleId: string;
  let professionalId: string;
  let customerId: string;
  let serviceId: string;

  const authed = (method: 'get' | 'post', url: string) =>
    request(app.getHttpServer())[method](url).set('Authorization', `Bearer ${token}`);

  const bookAt = (startAt: string) =>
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
    unitId = unit.id;
    const schedule = await prisma.operationalSchedule.create({
      data: { tenantId, unitId, displayName: 'Cadeira 01', status: 'ACTIVE' },
    });
    scheduleId = schedule.id;
    const professional = await prisma.professional.create({ data: { tenantId, name: 'João' } });
    professionalId = professional.id;
    const customer = await prisma.customer.create({ data: { tenantId, name: 'Cliente' } });
    customerId = customer.id;
    const service = await prisma.service.create({
      data: { tenantId, name: 'Corte', durationMinutes: 30, price: 40 },
    });
    serviceId = service.id;

    // Escala quarta 09:00-12:00 (local) = 12:00-15:00Z.
    await prisma.operationalScheduleProfessional.create({
      data: {
        tenantId,
        operationalScheduleId: scheduleId,
        professionalId,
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

  it('cria um agendamento dentro da disponibilidade, atribuindo o profissional da escala', async () => {
    const response = await bookAt('2026-07-15T12:00:00.000Z').expect(201);
    const body = response.body as { professionalId: string; endAt: string; status: string };

    expect(body.professionalId).toBe(professionalId);
    expect(body.endAt).toBe('2026-07-15T12:30:00.000Z');
    expect(body.status).toBe('SCHEDULED');
  });

  it('rejeita agendamento que conflita com um existente', async () => {
    // 12:15 sobrepõe o 12:00-12:30 já criado.
    const response = await bookAt('2026-07-15T12:15:00.000Z').expect(409);
    expect((response.body as { message: string }).message).toContain('Já existe um agendamento');
  });

  it('permite agendamento adjacente (sem sobreposição)', async () => {
    await bookAt('2026-07-15T12:30:00.000Z').expect(201);
  });

  it('rejeita agendamento fora da disponibilidade (fora da escala)', async () => {
    // 08:00 local = 11:00Z, antes da escala.
    await bookAt('2026-07-15T11:00:00.000Z').expect(400);
  });

  it('duas reservas concorrentes no mesmo horário: uma cria, outra falha', async () => {
    const slot = '2026-07-15T13:00:00.000Z';
    const [a, b] = await Promise.all([bookAt(slot), bookAt(slot)]);

    const statuses = [a.status, b.status].sort();
    expect(statuses).toEqual([201, 409]);

    const count = await prisma.appointment.count({
      where: { operationalScheduleId: scheduleId, startAt: new Date(slot) },
    });
    expect(count).toBe(1);
  });
});
