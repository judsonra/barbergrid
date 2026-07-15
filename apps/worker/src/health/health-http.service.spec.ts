import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { get } from 'http';
import { HealthHttpService } from './health-http.service';
import { NotificationRuntimeService } from '../notifications/notification-runtime.service';

const TEST_PORT = '3199';

interface IHttpResult {
  statusCode: number;
  body: Record<string, unknown>;
}

function httpGetStatus(path: string): Promise<IHttpResult> {
  return new Promise((resolve, reject) => {
    get(`http://127.0.0.1:${TEST_PORT}${path}`, (res) => {
      let body = '';
      res.on('data', (chunk: Buffer) => (body += chunk.toString()));
      res.on('end', () =>
        resolve({
          statusCode: res.statusCode ?? 0,
          body: JSON.parse(body) as Record<string, unknown>,
        }),
      );
    }).on('error', reject);
  });
}

describe('HealthHttpService', () => {
  let service: HealthHttpService;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        HealthHttpService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string, defaultValue: string) =>
              key === 'WORKER_PORT' ? TEST_PORT : defaultValue,
            ),
          },
        },
        {
          provide: NotificationRuntimeService,
          useValue: { isHealthy: jest.fn().mockResolvedValue(true) },
        },
      ],
    }).compile();

    service = moduleRef.get(HealthHttpService);
    service.onModuleInit();
    await new Promise((resolve) => setTimeout(resolve, 100));
  });

  afterAll(() => {
    service.onModuleDestroy();
  });

  it('GET /health/live returns 200 with status ok', async () => {
    const response = await httpGetStatus('/health/live');

    expect(response.statusCode).toBe(200);
    expect(response.body).toMatchObject({ status: 'ok', service: 'worker' });
  });

  it('GET /health/ready returns 200 with dependencies', async () => {
    const response = await httpGetStatus('/health/ready');

    expect(response.statusCode).toBe(200);
    expect(response.body).toMatchObject({ status: 'ok', dependencies: { redis: 'ok' } });
  });

  it('GET unknown path returns 404', async () => {
    const response = await httpGetStatus('/nope');

    expect(response.statusCode).toBe(404);
  });
});
