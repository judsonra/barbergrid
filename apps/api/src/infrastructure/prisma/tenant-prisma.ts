import { TenantContextService } from '../tenant-context/tenant-context.service';
import { PrismaService } from './prisma.service';

/** Modelos que exigem isolamento por tenant (todos os modelos de negócio). */
const TENANT_SCOPED_MODELS = new Set([
  'UserProfile',
  'Unit',
  'Professional',
  'ProfessionalUnit',
  'OperationalSchedule',
  'OperationalScheduleProfessional',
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
            return query(args);
          }

          if (operation === 'create') {
            args.data = { ...(args.data as Record<string, unknown>), tenantId };
            return query(args);
          }

          if (operation === 'createMany') {
            const rows = Array.isArray(args.data) ? args.data : [args.data ?? {}];
            args.data = rows.map((row) => ({ ...row, tenantId }));
            return query(args);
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

            return query(args);
          }

          throw new TenantIsolationError(model, operation);
        },
      },
    },
  });
}

export type TenantPrismaClient = ReturnType<typeof createTenantScopedClient>;

export const TENANT_PRISMA = Symbol('TENANT_PRISMA');
