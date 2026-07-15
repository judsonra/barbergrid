import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import type { IAppointmentNotificationEvent } from '@barbershop/contracts';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationQueueService } from './notification-queue.service';

interface IClaimedOutbox {
  id: string;
  payload: IAppointmentNotificationEvent;
}

@Injectable()
export class OutboxDispatcherService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(OutboxDispatcherService.name);
  private timer: NodeJS.Timeout | undefined;
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly queues: NotificationQueueService,
  ) {}

  onModuleInit(): void {
    this.timer = setInterval(() => void this.dispatch(), 2_000);
    this.timer.unref();
    void this.dispatch();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  async dispatch(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      const rows = await this.claim();
      for (const row of rows) await this.publish(row);
    } catch (error) {
      this.logger.error('Falha ao buscar eventos da outbox', error);
    } finally {
      this.running = false;
    }
  }

  private claim(): Promise<IClaimedOutbox[]> {
    return this.prisma.$queryRaw<IClaimedOutbox[]>`
      UPDATE notification_outbox
      SET status = 'PROCESSING', locked_at = NOW(), attempts = attempts + 1, updated_at = NOW()
      WHERE id IN (
        SELECT id FROM notification_outbox
        WHERE (status = 'PENDING' AND available_at <= NOW())
           OR (status = 'PROCESSING' AND locked_at < NOW() - INTERVAL '5 minutes')
        ORDER BY created_at
        FOR UPDATE SKIP LOCKED
        LIMIT 20
      )
      RETURNING id, payload
    `;
  }

  private async publish(row: IClaimedOutbox): Promise<void> {
    try {
      await this.queues.publish(row.payload);
      await this.prisma.notificationOutbox.update({
        where: { id: row.id },
        data: { status: 'PUBLISHED', publishedAt: new Date(), lockedAt: null, lastError: null },
      });
      this.logger.log(JSON.stringify({ event: 'outbox.published', eventId: row.id }));
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      await this.prisma.notificationOutbox.update({
        where: { id: row.id },
        data: {
          status: 'PENDING',
          lockedAt: null,
          lastError: message.slice(0, 2_000),
          availableAt: new Date(Date.now() + 10_000),
        },
      });
      this.logger.warn(JSON.stringify({ event: 'outbox.retry', eventId: row.id, error: message }));
    }
  }
}
