import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { IHealthCheckResponse, IHealthReadyResponse } from '@barbershop/contracts';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';

const SERVICE_NAME = 'api';

@Injectable()
export class HealthService {
  constructor(
    private readonly configService: ConfigService,
    private readonly prismaService: PrismaService,
  ) {}

  live(): IHealthCheckResponse {
    return {
      status: 'ok',
      service: SERVICE_NAME,
      version: this.configService.get<string>('APP_VERSION', 'dev'),
      timestamp: new Date().toISOString(),
    };
  }

  async ready(): Promise<IHealthReadyResponse> {
    const databaseHealthy = await this.prismaService.isHealthy();

    return {
      ...this.live(),
      status: databaseHealthy ? 'ok' : 'error',
      dependencies: {
        database: databaseHealthy ? 'ok' : 'error',
      },
    };
  }
}
