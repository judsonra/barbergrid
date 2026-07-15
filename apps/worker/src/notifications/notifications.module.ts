import { Module } from '@nestjs/common';
import { AppointmentValidatorService } from './appointment-validator.service';
import { NOTIFICATION_PROVIDER } from './notification-provider';
import { NotificationRuntimeService } from './notification-runtime.service';
import { SmtpNotificationProvider } from './smtp-notification.provider';

@Module({
  providers: [
    AppointmentValidatorService,
    SmtpNotificationProvider,
    { provide: NOTIFICATION_PROVIDER, useExisting: SmtpNotificationProvider },
    NotificationRuntimeService,
  ],
  exports: [NotificationRuntimeService],
})
export class NotificationsModule {}
