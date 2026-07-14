import type { ResourceStatusValue } from '@barbershop/contracts';

type TagSeverity = 'success' | 'secondary' | 'info' | 'warn' | 'danger';

export const STATUS_OPTIONS = [
  { label: 'Todos', value: null },
  { label: 'Ativos', value: 'ACTIVE' },
  { label: 'Inativos', value: 'INACTIVE' },
];

export function statusSeverity(status: ResourceStatusValue): TagSeverity {
  return status === 'ACTIVE' ? 'success' : 'secondary';
}

export function statusLabel(status: ResourceStatusValue): string {
  return status === 'ACTIVE' ? 'Ativo' : 'Inativo';
}
