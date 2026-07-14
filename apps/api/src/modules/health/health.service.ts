import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { IHealthCheckResponse, IHealthReadyResponse } from '@barbershop/contracts';

const SERVICE_NAME = 'api';

@Injectable()
export class HealthService {
  constructor(private readonly configService: ConfigService) {}

  live(): IHealthCheckResponse {
    return {
      status: 'ok',
      service: SERVICE_NAME,
      version: this.configService.get<string>('APP_VERSION', 'dev'),
      timestamp: new Date().toISOString(),
    };
  }

  ready(): IHealthReadyResponse {
    // Verificações reais de dependências (PostgreSQL, Redis) serão adicionadas
    // quando os respectivos clients existirem (Fases 1 e 4 do plano).
    return {
      ...this.live(),
      dependencies: {},
    };
  }
}
