import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'crypto';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import {
  TENANT_PRISMA,
  TenantIsolationError,
  TenantPrismaClient,
} from '../src/infrastructure/prisma/tenant-prisma';
import {
  TenantContextMissingError,
  TenantContextService,
} from '../src/infrastructure/tenant-context/tenant-context.service';

describe('Isolamento multitenant (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let scoped: TenantPrismaClient;
  let context: TenantContextService;

  const suffix = randomUUID().slice(0, 8);
  let tenantAId: string;
  let tenantBId: string;
  let unitAId: string;
  let unitBId: string;

  // O await precisa ocorrer dentro do run(): PrismaPromise só executa no then().
  const runAs = <T>(tenantId: string, fn: () => Promise<T>): Promise<T> =>
    context.run({ requestId: randomUUID(), tenantId }, async () => await fn());

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();

    prisma = app.get(PrismaService);
    scoped = app.get(TENANT_PRISMA);
    context = app.get(TenantContextService);

    const tenantA = await prisma.tenant.create({
      data: { name: `Tenant A ${suffix}`, slug: `tenant-a-${suffix}` },
    });
    const tenantB = await prisma.tenant.create({
      data: { name: `Tenant B ${suffix}`, slug: `tenant-b-${suffix}` },
    });
    tenantAId = tenantA.id;
    tenantBId = tenantB.id;

    const unitA = await prisma.unit.create({
      data: { tenantId: tenantAId, name: `Unidade A ${suffix}` },
    });
    const unitB = await prisma.unit.create({
      data: { tenantId: tenantBId, name: `Unidade B ${suffix}` },
    });
    unitAId = unitA.id;
    unitBId = unitB.id;
  });

  afterAll(async () => {
    await prisma.unit.deleteMany({ where: { tenantId: { in: [tenantAId, tenantBId] } } });
    await prisma.tenant.deleteMany({ where: { id: { in: [tenantAId, tenantBId] } } });
    await app.close();
  });

  it('não lista registros de outro tenant', async () => {
    const units = await runAs(tenantAId, () => scoped.unit.findMany());

    expect(units.map((unit) => unit.id)).toContain(unitAId);
    expect(units.map((unit) => unit.id)).not.toContain(unitBId);
    expect(units.every((unit) => unit.tenantId === tenantAId)).toBe(true);
  });

  it('não lê registro de outro tenant por chave única', async () => {
    const result = await runAs(tenantAId, () => scoped.unit.findUnique({ where: { id: unitBId } }));

    expect(result).toBeNull();
  });

  it('não altera registro de outro tenant', async () => {
    await expect(
      runAs(tenantAId, () =>
        scoped.unit.update({ where: { id: unitBId }, data: { name: 'invadido' } }),
      ),
    ).rejects.toThrow(TenantIsolationError);

    const untouched = await prisma.unit.findUnique({ where: { id: unitBId } });
    expect(untouched?.name).toBe(`Unidade B ${suffix}`);
  });

  it('não remove registro de outro tenant, nem em lote', async () => {
    await expect(
      runAs(tenantAId, () => scoped.unit.delete({ where: { id: unitBId } })),
    ).rejects.toThrow(TenantIsolationError);

    const bulk = await runAs(tenantAId, () => scoped.unit.deleteMany({ where: { id: unitBId } }));
    expect(bulk.count).toBe(0);
  });

  it('força o tenant do contexto na criação, ignorando tenant externo', async () => {
    const created = await runAs(tenantAId, () =>
      scoped.unit.create({
        data: { tenantId: tenantBId, name: `Forjada ${suffix}` },
      }),
    );

    expect(created.tenantId).toBe(tenantAId);
    await prisma.unit.delete({ where: { id: created.id } });
  });

  it('bloqueia acesso a modelos de negócio sem contexto de tenant', async () => {
    await expect(scoped.unit.findMany()).rejects.toThrow(TenantContextMissingError);
  });

  it('permite acesso ao modelo Tenant (não escopado) sem contexto', async () => {
    const tenant = await scoped.tenant.findUnique({ where: { id: tenantAId } });

    expect(tenant?.id).toBe(tenantAId);
  });
});
