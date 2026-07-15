import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER } from '@nestjs/core';
import { PrismaModule } from './infrastructure/prisma/prisma.module';
import { TenantContextMiddleware } from './infrastructure/tenant-context/tenant-context.middleware';
import { TenantContextModule } from './infrastructure/tenant-context/tenant-context.module';
import { NotificationsInfrastructureModule } from './infrastructure/notifications/notifications.module';
import { HttpExceptionFilter } from './shared/filters/http-exception.filter';
import { AppointmentsModule } from './modules/appointments/appointments.module';
import { AuthModule } from './modules/auth/auth.module';
import { CustomersModule } from './modules/customers/customers.module';
import { HealthModule } from './modules/health/health.module';
import { OnboardingModule } from './modules/onboarding/onboarding.module';
import { OperationalSchedulesModule } from './modules/operational-schedules/operational-schedules.module';
import { ProfessionalsModule } from './modules/professionals/professionals.module';
import { SchedulingModule } from './modules/scheduling/scheduling.module';
import { ServicesModule } from './modules/services/services.module';
import { UnitsModule } from './modules/units/units.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env'],
    }),
    TenantContextModule,
    PrismaModule,
    NotificationsInfrastructureModule,
    AuthModule,
    HealthModule,
    OnboardingModule,
    UnitsModule,
    ProfessionalsModule,
    OperationalSchedulesModule,
    ServicesModule,
    CustomersModule,
    SchedulingModule,
    AppointmentsModule,
  ],
  providers: [
    {
      provide: APP_FILTER,
      useClass: HttpExceptionFilter,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(TenantContextMiddleware).forRoutes('*');
  }
}
