import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import type { IHealthCheckResponse, IHealthReadyResponse } from '@barbershop/contracts';
import { Public } from '../auth/public.decorator';
import { HealthService } from './health.service';

@Public()
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get('live')
  live(): IHealthCheckResponse {
    return this.healthService.live();
  }

  @Get('ready')
  async ready(): Promise<IHealthReadyResponse> {
    const response = await this.healthService.ready();

    if (response.status !== 'ok') {
      throw new ServiceUnavailableException(response);
    }

    return response;
  }
}
