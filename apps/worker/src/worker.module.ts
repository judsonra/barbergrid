import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { HealthHttpService } from './health/health-http.service';
import { NotificationsModule } from './notifications/notifications.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env'],
    }),
    NotificationsModule,
  ],
  providers: [HealthHttpService],
})
export class WorkerModule {}
