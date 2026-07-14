import { Controller, Get } from '@nestjs/common';
import type { IHealthCheckResponse, IHealthReadyResponse } from '@barbershop/contracts';
import { HealthService } from './health.service';

@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get('live')
  live(): IHealthCheckResponse {
    return this.healthService.live();
  }

  @Get('ready')
  ready(): IHealthReadyResponse {
    return this.healthService.ready();
  }
}
