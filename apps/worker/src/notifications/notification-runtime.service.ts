import { Inject, Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type {
  IDeadLetterJob,
  IEmailNotificationJob,
  IReminderNotificationJob,
} from '@barbershop/contracts';
import { NOTIFICATION_QUEUES } from '@barbershop/contracts';
import { Job, Queue, Worker } from 'bullmq';
import { AppointmentValidatorService } from './appointment-validator.service';
import { INotificationProvider, NOTIFICATION_PROVIDER } from './notification-provider';
import { renderNotification } from './notification-templates';

function connectionFrom(urlValue: string): {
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
export class NotificationRuntimeService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(NotificationRuntimeService.name);
  private readonly connection: ReturnType<typeof connectionFrom>;
  private readonly timeoutMs: number;
  private emailWorker: Worker<IEmailNotificationJob> | undefined;
  private reminderWorker: Worker<IReminderNotificationJob> | undefined;
  private emailDlq: Queue | undefined;
  private reminderDlq: Queue | undefined;

  constructor(
    config: ConfigService,
    @Inject(NOTIFICATION_PROVIDER) private readonly provider: INotificationProvider,
    private readonly validator: AppointmentValidatorService,
  ) {
    this.connection = connectionFrom(config.get('REDIS_URL', 'redis://redis:6379'));
    this.timeoutMs = Number(config.get('NOTIFICATION_TIMEOUT_MS', '15000'));
  }

  onModuleInit(): void {
    this.emailDlq = new Queue(NOTIFICATION_QUEUES.emailDeadLetter, { connection: this.connection });
    this.reminderDlq = new Queue(NOTIFICATION_QUEUES.reminderDeadLetter, {
      connection: this.connection,
    });
    this.emailWorker = new Worker(NOTIFICATION_QUEUES.email, (job) => this.processEmail(job), {
      connection: this.connection,
      concurrency: 10,
      lockDuration: this.timeoutMs + 5_000,
    });
    this.reminderWorker = new Worker(
      NOTIFICATION_QUEUES.reminder,
      (job) => this.processReminder(job),
      { connection: this.connection, concurrency: 10, lockDuration: this.timeoutMs + 5_000 },
    );
    this.observe(this.emailWorker, this.emailDlq, NOTIFICATION_QUEUES.email);
    this.observe(this.reminderWorker, this.reminderDlq, NOTIFICATION_QUEUES.reminder);
  }

  async isHealthy(): Promise<boolean> {
    try {
      await this.emailDlq?.getJobCounts('waiting');
      return this.emailDlq !== undefined;
    } catch {
      return false;
    }
  }

  async onModuleDestroy(): Promise<void> {
    await Promise.all([
      this.emailWorker?.close(),
      this.reminderWorker?.close(),
      this.emailDlq?.close(),
      this.reminderDlq?.close(),
    ]);
  }

  private async processEmail(job: Job<IEmailNotificationJob>): Promise<void> {
    await this.withTimeout(
      this.provider.send(renderNotification(job.data.type, job.data.snapshot)),
    );
  }

  private async processReminder(job: Job<IReminderNotificationJob>): Promise<void> {
    const current = await this.validator.isReminderCurrent(
      job.data.appointmentId,
      job.data.tenantId,
      job.data.expectedStartAt,
    );
    if (!current) {
      this.logger.log(JSON.stringify({ event: 'reminder.skipped', jobId: job.id }));
      return;
    }
    await this.withTimeout(
      this.provider.send(renderNotification('APPOINTMENT_REMINDER', job.data.snapshot)),
    );
  }

  private observe(worker: Worker, dlq: Queue, sourceQueue: string): void {
    worker.on('completed', (job) =>
      this.logger.log(
        JSON.stringify({ event: 'notification.completed', queue: sourceQueue, jobId: job.id }),
      ),
    );
    worker.on('failed', (job, error) => {
      this.logger.warn(
        JSON.stringify({
          event: 'notification.failed',
          queue: sourceQueue,
          jobId: job?.id,
          attempt: job?.attemptsMade,
          error: error.message,
        }),
      );
      const maxAttempts = Number(job?.opts.attempts ?? 1);
      if (job && job.attemptsMade >= maxAttempts) void this.moveToDeadLetter(job, error, dlq);
    });
    worker.on('error', (error) => this.logger.error(`Erro no worker ${sourceQueue}`, error));
  }

  private async moveToDeadLetter(job: Job, error: Error, dlq: Queue): Promise<void> {
    const payload: IDeadLetterJob = {
      sourceQueue: job.queueName,
      sourceJobId: job.id,
      failedAt: new Date().toISOString(),
      attemptsMade: job.attemptsMade,
      error: error.message,
      payload: job.data,
    };
    await dlq.add('dead-letter', payload, {
      jobId: `dlq-${job.id}`,
      removeOnComplete: false,
      removeOnFail: false,
    });
  }

  private async withTimeout<T>(operation: Promise<T>): Promise<T> {
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(new Error('Notification processing timeout')),
        this.timeoutMs,
      );
    });
    try {
      return await Promise.race([operation, timeout]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
}
