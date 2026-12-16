export type MonitoringEnv = 'prod' | 'dev';
export type MonitoringWindow = '1h' | '6h' | '24h' | '7d';

export interface ServiceMetricSummary {
  name: string;
  up: boolean;
  podsReady: number;
  restarts: number;
  rps: number;
  errorRate5xx: number;
  latencyP95Ms: number;
  jvmHeapPercent: number;
  hikariActive: number;
  hikariPending: number;
}

export interface BlackboxProbeSummary {
  target: string;
  up: boolean;
  latencyMs: number;
}

export interface ActiveAlertSummary {
  name: string;
  severity: string;
  summary: string;
}

export interface MonitoringTimePoint {
  timestamp: string;
  cpuPercent: number;
  memoryPercent: number;
  latencyP95Ms: number;
}

export interface MonitoringSnapshot {
  env: MonitoringEnv;
  namespace: 'shoploc' | 'shoploc-dev';
  window: MonitoringWindow;
  collectedAt: string;
  prometheusAvailable: boolean;
  node: {
    cpuPercent: number;
    memoryPercent: number;
    diskPercent: number;
  };
  probes: BlackboxProbeSummary[];
  alerts: ActiveAlertSummary[];
  services: ServiceMetricSummary[];
  series: MonitoringTimePoint[];
}
