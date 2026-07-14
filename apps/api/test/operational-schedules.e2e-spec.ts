import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { AppointmentStatus } from '../src/generated/prisma/enums';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { fetchTestToken, removeTestTenant, setupTestTenant } from './helpers/auth-test.helper';

interface IScheduleBody {
  id: string;
  status: string;
  unitId: string;
}

describe('Operational Schedules (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let token: string;
  let sub: string;
  let tenantId: string;
  let unitId: string;
  let scheduleAId: string;
  let scheduleBId: string;
  let scheduleCId: string;

  const authed = (method: 'get' | 'post' | 'patch', url: string) =>
    request(app.getHttpServer())[method](url).set('Authorization', `Bearer ${token}`);

  const createSchedule = async (displayName: string): Promise<string> => {
    const response = await authed('post', '/api/v1/operational-schedules')
      .send({ unitId, displayName })
      .expect(201);
    return (response.body as IScheduleBody).id;
  };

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
    await prisma.tenant.update({
      where: { id: tenantId },
      data: { maxOperationalSchedules: 2 },
    });

    const unit = await prisma.unit.create({ data: { tenantId, name: 'Unidade Centro' } });
    unitId = unit.id;
  });

  afterAll(async () => {
    await removeTestTenant(prisma, sub);
    await app.close();
  });

  it('permite cadastrar agendas além do limite, todas inativas', async () => {
    scheduleAId = await createSchedule('Cadeira 01');
    scheduleBId = await createSchedule('Cadeira 02');
    scheduleCId = await createSchedule('Espaço VIP');

    const response = await authed('get', '/api/v1/operational-schedules').expect(200);
    const body = response.body as { total: number; items: IScheduleBody[] };

    expect(body.total).toBe(3);
    expect(body.items.every((schedule) => schedule.status === 'INACTIVE')).toBe(true);
  });

  it('ativa agendas até o limite contratado', async () => {
    const first = await authed(
      'post',
      `/api/v1/operational-schedules/${scheduleAId}/activate`,
    ).expect(201);
    expect((first.body as IScheduleBody).status).toBe('ACTIVE');

    const second = await authed(
      'post',
      `/api/v1/operational-schedules/${scheduleBId}/activate`,
    ).expect(201);
    expect((second.body as IScheduleBody).status).toBe('ACTIVE');
  });

  it('impede ativação acima do limite com mensagem orientativa', async () => {
    const response = await authed(
      'post',
      `/api/v1/operational-schedules/${scheduleCId}/activate`,
    ).expect(409);

    expect((response.body as { message: string }).message).toContain(
      'Seu plano permite até 2 Agendas Operacionais ativas',
    );
  });

  it('reporta o uso do plano', async () => {
    const response = await authed('get', '/api/v1/operational-schedules/usage').expect(200);

    expect(response.body).toEqual({ limit: 2, active: 2, available: 0 });
  });

  it('desativar libera a vaga e permite nova ativação', async () => {
    await authed('post', `/api/v1/operational-schedules/${scheduleBId}/deactivate`).expect(201);
    await authed('post', `/api/v1/operational-schedules/${scheduleCId}/activate`).expect(201);

    const usage = await authed('get', '/api/v1/operational-schedules/usage').expect(200);
    expect(usage.body).toEqual({ limit: 2, active: 2, available: 0 });
  });

  it('ativações concorrentes não excedem o limite (lock por tenant)', async () => {
    await authed('post', `/api/v1/operational-schedules/${scheduleCId}/deactivate`).expect(201);

    const [first, second] = await Promise.all([
      authed('post', `/api/v1/operational-schedules/${scheduleBId}/activate`),
      authed('post', `/api/v1/operational-schedules/${scheduleCId}/activate`),
    ]);

    const statuses = [first.status, second.status].sort();
    expect(statuses).toEqual([201, 409]);

    const active = await prisma.operationalSchedule.count({
      where: { tenantId, status: 'ACTIVE' },
    });
    expect(active).toBe(2);
  });

  it('bloqueia desativação com agendamentos futuros', async () => {
    const customer = await prisma.customer.create({
      data: { tenantId, name: 'Cliente Futuro' },
    });
    const service = await prisma.service.create({
      data: { tenantId, name: 'Corte', durationMinutes: 30, price: 50 },
    });
    const startAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const appointment = await prisma.appointment.create({
      data: {
        tenantId,
        unitId,
        operationalScheduleId: scheduleAId,
        customerId: customer.id,
        serviceId: service.id,
        startAt,
        endAt: new Date(startAt.getTime() + 30 * 60 * 1000),
        status: AppointmentStatus.SCHEDULED,
      },
    });

    const blocked = await authed(
      'post',
      `/api/v1/operational-schedules/${scheduleAId}/deactivate`,
    ).expect(409);
    expect((blocked.body as { message: string }).message).toContain('agendamentos futuros');

    await prisma.appointment.delete({ where: { id: appointment.id } });
    await authed('post', `/api/v1/operational-schedules/${scheduleAId}/deactivate`).expect(201);
  });

  it('não move agenda ativa para outra unidade', async () => {
    const otherUnit = await prisma.unit.create({ data: { tenantId, name: 'Unidade Nova' } });

    await authed('patch', `/api/v1/operational-schedules/${scheduleBId}`)
      .send({ unitId: otherUnit.id })
      .expect(409);

    await authed('post', `/api/v1/operational-schedules/${scheduleBId}/deactivate`).expect(201);
    const moved = await authed('patch', `/api/v1/operational-schedules/${scheduleBId}`)
      .send({ unitId: otherUnit.id })
      .expect(200);
    expect((moved.body as IScheduleBody).unitId).toBe(otherUnit.id);
  });
});
