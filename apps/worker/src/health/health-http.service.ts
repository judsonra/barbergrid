import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createServer, Server, ServerResponse } from 'http';
import type { IHealthCheckResponse, IHealthReadyResponse } from '@barbershop/contracts';
import { NotificationRuntimeService } from '../notifications/notification-runtime.service';

const SERVICE_NAME = 'worker';

/**
 * Servidor HTTP mínimo para liveness/readiness do worker.
 * Também mantém o processo standalone ativo entre jobs.
 */
@Injectable()
export class HealthHttpService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(HealthHttpService.name);
  private server: Server | undefined;

  constructor(
    private readonly configService: ConfigService,
    private readonly notifications: NotificationRuntimeService,
  ) {}

  onModuleInit(): void {
    const port = Number(this.configService.get<string>('WORKER_PORT', '3001'));

    this.server = createServer((req, res) => {
      if (req.url === '/health/live') {
        this.respond(res, 200, this.live());
        return;
      }
      if (req.url === '/health/ready') {
        void this.ready().then((body) => this.respond(res, body.status === 'ok' ? 200 : 503, body));
        return;
      }
      this.respond(res, 404, { message: 'Not Found' });
    });

    this.server.listen(port, () => {
      this.logger.log(`Health endpoints disponíveis na porta ${port}`);
    });
  }

  onModuleDestroy(): void {
    this.server?.close();
  }

  live(): IHealthCheckResponse {
    return {
      status: 'ok',
      service: SERVICE_NAME,
      version: this.configService.get<string>('APP_VERSION', 'dev'),
      timestamp: new Date().toISOString(),
    };
  }

  async ready(): Promise<IHealthReadyResponse> {
    const redisHealthy = await this.notifications.isHealthy();
    return {
      ...this.live(),
      status: redisHealthy ? 'ok' : 'error',
      dependencies: { redis: redisHealthy ? 'ok' : 'error' },
    };
  }

  private respond(res: ServerResponse, statusCode: number, body: unknown): void {
    res.writeHead(statusCode, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(body));
  }
}
