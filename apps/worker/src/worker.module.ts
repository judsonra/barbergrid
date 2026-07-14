import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { HealthHttpService } from './health/health-http.service';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env'],
    }),
  ],
  providers: [HealthHttpService],
})
export class WorkerModule {}
