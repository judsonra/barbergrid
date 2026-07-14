import { Global, Module } from '@nestjs/common';
import { TenantContextService } from '../tenant-context/tenant-context.service';
import { PrismaService } from './prisma.service';
import { createTenantScopedClient, TENANT_PRISMA } from './tenant-prisma';

@Global()
@Module({
  providers: [
    PrismaService,
    {
      provide: TENANT_PRISMA,
      inject: [PrismaService, TenantContextService],
      useFactory: (prisma: PrismaService, context: TenantContextService) =>
        createTenantScopedClient(prisma, context),
    },
  ],
  exports: [PrismaService, TENANT_PRISMA],
})
export class PrismaModule {}
