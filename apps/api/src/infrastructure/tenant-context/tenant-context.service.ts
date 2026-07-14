import { Injectable } from '@nestjs/common';
import { AsyncLocalStorage } from 'async_hooks';

export interface ITenantContext {
  requestId: string;
  tenantId?: string;
  userId?: string;
}

export class TenantContextMissingError extends Error {
  constructor() {
    super('Tenant context is not set for the current execution scope');
    this.name = 'TenantContextMissingError';
  }
}

/**
 * Contexto de execução por requisição (AsyncLocalStorage).
 * O tenant é definido pela camada de autenticação — nunca por dados do frontend.
 */
@Injectable()
export class TenantContextService {
  private readonly storage = new AsyncLocalStorage<ITenantContext>();

  run<T>(context: ITenantContext, callback: () => T): T {
    return this.storage.run(context, callback);
  }

  current(): ITenantContext | undefined {
    return this.storage.getStore();
  }

  setTenant(tenantId: string, userId?: string): void {
    const store = this.storage.getStore();
    if (!store) {
      throw new TenantContextMissingError();
    }
    store.tenantId = tenantId;
    if (userId !== undefined) {
      store.userId = userId;
    }
  }

  get tenantId(): string {
    const tenantId = this.storage.getStore()?.tenantId;
    if (!tenantId) {
      throw new TenantContextMissingError();
    }
    return tenantId;
  }
}
