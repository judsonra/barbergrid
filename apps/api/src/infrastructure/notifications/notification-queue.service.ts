import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  IAppointmentNotificationEvent,
  IReminderNotificationJob,
  NOTIFICATION_CONTRACT_VERSION,
  NOTIFICATION_QUEUES,
  reminderJobId,
} from '@barbershop/contracts';
import { Queue } from 'bullmq';

function redisConnection(urlValue: string): {
  host: string;
  port: number;
  password?: string;
  lazyConnect: boolean;
  maxRetriesPerRequest: null;
} {
  const url = new URL(urlValue);
  return {
    host: url.hostname,
    port: Number(url.port || 6379),
    lazyConnect: true,
    maxRetriesPerRequest: null,
    ...(url.password ? { password: decodeURIComponent(url.password) } : {}),
  };
}

@Injectable()
export class NotificationQueueService implements OnModuleDestroy {
  readonly emailQueue: Queue;
  readonly reminderQueue: Queue;
  readonly reminderLeadMs: number;

  constructor(config: ConfigService) {
    const connection = redisConnection(config.get('REDIS_URL', 'redis://redis:6379'));
    this.reminderLeadMs = Number(config.get('REMINDER_LEAD_HOURS', '24')) * 3_600_000;
    this.emailQueue = new Queue(NOTIFICATION_QUEUES.email, { connection });
    this.reminderQueue = new Queue(NOTIFICATION_QUEUES.reminder, { connection });
  }

  async publish(event: IAppointmentNotificationEvent): Promise<void> {
    await this.emailQueue.add(event.type, event, {
      jobId: event.eventId,
      attempts: 5,
      backoff: { type: 'exponential', delay: 1_000 },
      removeOnComplete: { age: 7 * 24 * 3_600, count: 10_000 },
      removeOnFail: false,
    });

    const id = reminderJobId(event.appointmentId);
    const previous = await this.reminderQueue.getJob(id);
    if (previous) await previous.remove();
    if (event.type === 'APPOINTMENT_CANCELED') return;

    const sendAt = new Date(event.snapshot.startAt).getTime() - this.reminderLeadMs;
    const delay = sendAt - Date.now();
    if (delay <= 0) return;

    const reminder: IReminderNotificationJob = {
      version: NOTIFICATION_CONTRACT_VERSION,
      eventId: event.eventId,
      tenantId: event.tenantId,
      appointmentId: event.appointmentId,
      expectedStartAt: event.snapshot.startAt,
      snapshot: event.snapshot,
    };
    await this.reminderQueue.add('APPOINTMENT_REMINDER', reminder, {
      jobId: id,
      delay,
      attempts: 5,
      backoff: { type: 'exponential', delay: 1_000 },
      removeOnComplete: { age: 7 * 24 * 3_600, count: 10_000 },
      removeOnFail: false,
    });
  }

  async isHealthy(): Promise<boolean> {
    try {
      await this.emailQueue.getJobCounts('waiting');
      return true;
    } catch {
      return false;
    }
  }

  async onModuleDestroy(): Promise<void> {
    await Promise.all([this.emailQueue.close(), this.reminderQueue.close()]);
  }
}
