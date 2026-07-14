import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'crypto';
import { AppModule } from '../src/app.module';
import { AuditAction } from '../src/generated/prisma/enums';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { TENANT_PRISMA, TenantPrismaClient } from '../src/infrastructure/prisma/tenant-prisma';
import { TenantContextService } from '../src/infrastructure/tenant-context/tenant-context.service';

describe('Auditoria (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let scoped: TenantPrismaClient;
  let context: TenantContextService;

  const suffix = randomUUID().slice(0, 8);
  const userId = randomUUID();
  let tenantId: string;

  const runAs = <T>(fn: () => Promise<T>): Promise<T> =>
    context.run({ requestId: randomUUID(), tenantId, userId }, async () => await fn());

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();

    prisma = app.get(PrismaService);
    scoped = app.get(TENANT_PRISMA);
    context = app.get(TenantContextService);

    const tenant = await prisma.tenant.create({
      data: { name: `Tenant Audit ${suffix}`, slug: `tenant-audit-${suffix}` },
    });
    tenantId = tenant.id;
  });

  afterAll(async () => {
    await prisma.auditLog.deleteMany({ where: { tenantId } });
    await prisma.unit.deleteMany({ where: { tenantId } });
    await prisma.tenant.delete({ where: { id: tenantId } });
    await app.close();
  });

  it('registra create, update e delete com tenant, usuário, entidade e alterações', async () => {
    const unit = await runAs(() =>
      scoped.unit.create({ data: { tenantId, name: `Auditada ${suffix}` } }),
    );
    await runAs(() =>
      scoped.unit.update({ where: { id: unit.id }, data: { name: `Renomeada ${suffix}` } }),
    );
    await runAs(() => scoped.unit.delete({ where: { id: unit.id } }));

    const logs = await prisma.auditLog.findMany({
      where: { tenantId, entity: 'Unit' },
      orderBy: { createdAt: 'asc' },
    });

    expect(logs).toHaveLength(3);
    expect(logs.map((log) => log.action)).toEqual([
      AuditAction.CREATE,
      AuditAction.UPDATE,
      AuditAction.DELETE,
    ]);
    expect(logs.every((log) => log.userId === userId)).toBe(true);
    expect(logs.every((log) => log.tenantId === tenantId)).toBe(true);
    expect(logs[0]?.entityId).toBe(unit.id);
    expect(logs[1]?.changes).toMatchObject({ data: { name: `Renomeada ${suffix}` } });
    expect(logs.every((log) => log.createdAt instanceof Date)).toBe(true);
  });

  it('não registra auditoria para operações de leitura', async () => {
    await runAs(() => scoped.unit.findMany());

    const logs = await prisma.auditLog.findMany({ where: { tenantId, entity: 'Unit' } });

    expect(logs).toHaveLength(3);
  });
});
