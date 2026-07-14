import { Logger } from '@nestjs/common';
import { AuditAction } from '../../generated/prisma/enums';
import { TenantContextService } from '../tenant-context/tenant-context.service';
import { PrismaService } from './prisma.service';

/** Modelos que exigem isolamento por tenant (todos os modelos de negócio). */
const TENANT_SCOPED_MODELS = new Set([
  'UserProfile',
  'Unit',
  'Professional',
  'ProfessionalUnit',
  'ProfessionalService',
  'OperationalSchedule',
  'OperationalScheduleProfessional',
  'ScheduleBlock',
  'Service',
  'Customer',
  'Appointment',
]);

const WHERE_FILTERED_OPERATIONS = new Set([
  'findMany',
  'findFirst',
  'findFirstOrThrow',
  'count',
  'aggregate',
  'groupBy',
  'updateMany',
  'deleteMany',
]);

const UNIQUE_TARGET_OPERATIONS = new Set(['update', 'delete', 'findUnique', 'findUniqueOrThrow']);

export class TenantIsolationError extends Error {
  constructor(model: string, operation: string) {
    super(`Operation ${operation} on ${model} blocked: record does not belong to the tenant`);
    this.name = 'TenantIsolationError';
  }
}

interface IQueryArgs {
  where?: Record<string, unknown>;
  data?: Record<string, unknown> | Record<string, unknown>[];
}

type QueryFn = (args: IQueryArgs) => Promise<unknown>;

interface IOperationParams {
  model?: string;
  operation: string;
  args: IQueryArgs;
  query: QueryFn;
}

function uncapitalize(value: string): string {
  return value.charAt(0).toLowerCase() + value.slice(1);
}

const AUDIT_ACTION_BY_OPERATION: Record<string, AuditAction> = {
  create: AuditAction.CREATE,
  createMany: AuditAction.CREATE,
  update: AuditAction.UPDATE,
  updateMany: AuditAction.UPDATE,
  delete: AuditAction.DELETE,
  deleteMany: AuditAction.DELETE,
};

const auditLogger = new Logger('AuditTrail');

/** Snapshot serializável (Date/Decimal viram string) das alterações relevantes. */
function toJsonSnapshot(value: unknown): object | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  return JSON.parse(JSON.stringify(value)) as object;
}

async function recordAudit(
  prisma: PrismaService,
  context: TenantContextService,
  operation: string,
  model: string,
  args: IQueryArgs,
  result: unknown,
): Promise<void> {
  const action = AUDIT_ACTION_BY_OPERATION[operation];
  if (!action) {
    return;
  }

  const entityId =
    result && typeof result === 'object' && 'id' in result ? String(result.id) : undefined;

  const changes = toJsonSnapshot({
    data: args.data,
    where: action === AuditAction.CREATE ? undefined : args.where,
  });

  try {
    await prisma.auditLog.create({
      data: {
        tenantId: context.tenantId,
        userId: context.current()?.userId ?? null,
        action,
        entity: model,
        entityId: entityId ?? null,
        ...(changes !== undefined ? { changes } : {}),
      },
    });
  } catch (error) {
    auditLogger.error(
      `Falha ao registrar auditoria de ${operation} em ${model}`,
      error instanceof Error ? error.stack : String(error),
    );
  }
}

/**
 * Cria um client Prisma com filtro obrigatório de tenant em todos os modelos de negócio.
 *
 * - Leituras e operações em lote recebem `tenant_id` no `where` automaticamente.
 * - `create`/`createMany` recebem `tenant_id` do contexto (sobrescreve qualquer valor externo).
 * - Operações por chave única verificam a posse do registro antes de executar.
 * - `upsert` não é suportado em modelos de negócio (usar find + create/update).
 * - Sem contexto de tenant, qualquer acesso a modelo de negócio lança erro.
 */
export function createTenantScopedClient(prisma: PrismaService, context: TenantContextService) {
  return prisma.$extends({
    name: 'tenant-scope',
    query: {
      $allModels: {
        async $allOperations(params) {
          const { model, operation, args, query } = params as unknown as IOperationParams;

          if (!model || !TENANT_SCOPED_MODELS.has(model)) {
            return query(args);
          }

          const tenantId = context.tenantId;

          if (operation === 'upsert') {
            throw new TenantIsolationError(model, operation);
          }

          if (WHERE_FILTERED_OPERATIONS.has(operation)) {
            args.where = { ...(args.where ?? {}), tenantId };
            const result = await query(args);
            await recordAudit(prisma, context, operation, model, args, result);
            return result;
          }

          if (operation === 'create') {
            args.data = { ...(args.data as Record<string, unknown>), tenantId };
            const result = await query(args);
            await recordAudit(prisma, context, operation, model, args, result);
            return result;
          }

          if (operation === 'createMany') {
            const rows = Array.isArray(args.data) ? args.data : [args.data ?? {}];
            args.data = rows.map((row) => ({ ...row, tenantId }));
            const result = await query(args);
            await recordAudit(prisma, context, operation, model, args, result);
            return result;
          }

          if (UNIQUE_TARGET_OPERATIONS.has(operation)) {
            const delegate = (prisma as unknown as Record<string, unknown>)[
              uncapitalize(model)
            ] as {
              findFirst: (input: { where: Record<string, unknown> }) => Promise<unknown>;
            };
            const owned = await delegate.findFirst({
              where: { ...(args.where ?? {}), tenantId },
            });

            if (!owned) {
              if (operation === 'findUnique') {
                return null;
              }
              throw new TenantIsolationError(model, operation);
            }

            const result = await query(args);
            await recordAudit(prisma, context, operation, model, args, result);
            return result;
          }

          throw new TenantIsolationError(model, operation);
        },
      },
    },
  });
}

export type TenantPrismaClient = ReturnType<typeof createTenantScopedClient>;

export const TENANT_PRISMA = Symbol('TENANT_PRISMA');
