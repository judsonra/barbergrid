import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { HealthService } from './health.service';
import { NotificationQueueService } from '../../infrastructure/notifications/notification-queue.service';

describe('HealthService', () => {
  let service: HealthService;
  let prismaHealthy: jest.Mock;
  let redisHealthy: jest.Mock;

  beforeEach(async () => {
    prismaHealthy = jest.fn().mockResolvedValue(true);
    redisHealthy = jest.fn().mockResolvedValue(true);

    const moduleRef = await Test.createTestingModule({
      providers: [
        HealthService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((_key: string, defaultValue: string) => defaultValue),
          },
        },
        {
          provide: PrismaService,
          useValue: { isHealthy: prismaHealthy },
        },
        {
          provide: NotificationQueueService,
          useValue: { isHealthy: redisHealthy },
        },
      ],
    }).compile();

    service = moduleRef.get(HealthService);
  });

  it('should report liveness with service metadata', () => {
    const result = service.live();

    expect(result.status).toBe('ok');
    expect(result.service).toBe('api');
    expect(result.version).toBe('dev');
    expect(new Date(result.timestamp).getTime()).not.toBeNaN();
  });

  it('should report readiness ok when database is healthy', async () => {
    const result = await service.ready();

    expect(result.status).toBe('ok');
    expect(result.dependencies).toEqual({ database: 'ok', redis: 'ok' });
  });

  it('should report readiness error when database is down', async () => {
    prismaHealthy.mockResolvedValue(false);

    const result = await service.ready();

    expect(result.status).toBe('error');
    expect(result.dependencies).toEqual({ database: 'error', redis: 'ok' });
  });
});
