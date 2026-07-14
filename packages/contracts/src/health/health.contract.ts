export type HealthStatus = 'ok' | 'error';

export interface IHealthCheckResponse {
  status: HealthStatus;
  service: string;
  version: string;
  timestamp: string;
}

export interface IHealthReadyResponse extends IHealthCheckResponse {
  dependencies: Record<string, HealthStatus>;
}
