import { Global, Module } from '@nestjs/common';
import { NotificationQueueService } from './notification-queue.service';
import { OutboxDispatcherService } from './outbox-dispatcher.service';

@Global()
@Module({
  providers: [NotificationQueueService, OutboxDispatcherService],
  exports: [NotificationQueueService],
})
export class NotificationsInfrastructureModule {}
