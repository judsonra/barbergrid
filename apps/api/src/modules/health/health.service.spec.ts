import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { HealthService } from './health.service';

describe('HealthService', () => {
  let service: HealthService;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        HealthService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((_key: string, defaultValue: string) => defaultValue),
          },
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

  it('should report readiness including dependencies map', () => {
    const result = service.ready();

    expect(result.status).toBe('ok');
    expect(result.dependencies).toEqual({});
  });
});
