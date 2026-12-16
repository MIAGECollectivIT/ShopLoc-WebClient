import { z } from 'zod';
import type {
  ActiveAlertSummary,
  BlackboxProbeSummary,
  MonitoringEnv,
  MonitoringSnapshot,
  MonitoringTimePoint,
  MonitoringWindow,
  ServiceMetricSummary,
} from '@/types/monitoring';

export const MonitoringQuerySchema = z.object({
  env: z.enum(['prod', 'dev']).default('prod'),
  window: z.enum(['1h', '6h', '24h', '7d']).default('1h'),
});

const CACHE_TTL_MS = 20_000;
const REQUEST_TIMEOUT_MS = 3_000;

interface CacheEntry {
  expiresAt: number;
  data: MonitoringSnapshot;
}

const snapshotCache = new Map<string, CacheEntry>();

const WINDOW_CONFIG: Record<MonitoringWindow, { seconds: number; step: string }> = {
  '1h': { seconds: 3600, step: '120s' },
  '6h': { seconds: 21600, step: '300s' },
  '24h': { seconds: 86400, step: '900s' },
  '7d': { seconds: 604800, step: '3600s' },
};

const KNOWN_SERVICES = [
  'store-service',
  'sales-service',
  'loyalty-service',
  'users-service',
  'observability-service',
] as const;

function resolvePrometheusUrl(): string | null {
  const url =
    (typeof process !== 'undefined' && process.env?.PROMETHEUS_URL) ||
    (typeof import.meta !== 'undefined' && import.meta.env?.PROMETHEUS_URL) ||
    '';
  const trimmed = url.trim().replace(/\/+$/, '');
  return trimmed.length > 0 ? trimmed : null;
}

interface PromVectorResult {
  metric: Record<string, string>;
  value: [number, string];
}

interface PromMatrixResult {
  metric: Record<string, string>;
  values: Array<[number, string]>;
}

async function queryInstant(baseUrl: string, promql: string): Promise<PromVectorResult[]> {
  const params = new URLSearchParams({ query: promql });
  const res = await fetch(`${baseUrl}/api/v1/query?${params.toString()}`, {
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`Prometheus HTTP ${res.status}`);
  }
  const json = (await res.json()) as {
    status?: string;
    data?: { result?: PromVectorResult[] };
  };
  if (json.status !== 'success') {
    throw new Error('Prometheus query failed');
  }
  return Array.isArray(json.data?.result) ? json.data.result : [];
}

async function queryRange(
  baseUrl: string,
  promql: string,
  startSec: number,
  endSec: number,
  step: string
): Promise<PromMatrixResult[]> {
  const params = new URLSearchParams({
    query: promql,
    start: String(startSec),
    end: String(endSec),
    step,
  });
  const res = await fetch(`${baseUrl}/api/v1/query_range?${params.toString()}`, {
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`Prometheus HTTP ${res.status}`);
  }
  const json = (await res.json()) as {
    status?: string;
    data?: { result?: PromMatrixResult[] };
  };
  if (json.status !== 'success') {
    throw new Error('Prometheus range query failed');
  }
  return Array.isArray(json.data?.result) ? json.data.result : [];
}

function toNumber(raw: string | undefined): number {
  const n = Number(raw ?? 0);
  return Number.isFinite(n) ? n : 0;
}

function buildEmptySnapshot(
  env: MonitoringEnv,
  namespace: 'shoploc' | 'shoploc-dev',
  window: MonitoringWindow
): MonitoringSnapshot {
  return {
    env,
    namespace,
    window,
    collectedAt: new Date().toISOString(),
    prometheusAvailable: false,
    node: { cpuPercent: 0, memoryPercent: 0, diskPercent: 0 },
    probes: [],
    alerts: [],
    services: KNOWN_SERVICES.map((name) => ({
      name,
      up: false,
      podsReady: 0,
      restarts: 0,
      rps: 0,
      errorRate5xx: 0,
      latencyP95Ms: 0,
      jvmHeapPercent: 0,
      hikariActive: 0,
      hikariPending: 0,
    })),
    series: [],
  };
}

export async function getMonitoringSnapshot(
  env: MonitoringEnv,
  window: MonitoringWindow
): Promise<MonitoringSnapshot> {
  const namespace: 'shoploc' | 'shoploc-dev' = env === 'prod' ? 'shoploc' : 'shoploc-dev';
  const cacheKey = `${namespace}:${window}`;
  const cached = snapshotCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const baseUrl = resolvePrometheusUrl();
  if (!baseUrl) {
    return buildEmptySnapshot(env, namespace, window);
  }

  const endSec = Math.floor(Date.now() / 1000);
  const { seconds, step } = WINDOW_CONFIG[window];
  const startSec = endSec - seconds;

  try {
    const [
      nodeCpuVec,
      nodeMemVec,
      nodeDiskVec,
      probesVec,
      probeDurationVec,
      alertsVec,
      upVec,
      restartsVec,
      rpsVec,
      err5xxVec,
      p95Vec,
      heapVec,
      hikariActiveVec,
      hikariPendingVec,
      cpuRange,
      memRange,
      p95Range,
    ] = await Promise.all([
      queryInstant(baseUrl, '100 - (avg(rate(node_cpu_seconds_total{mode="idle"}[5m])) * 100)'),
      queryInstant(
        baseUrl,
        '(1 - (node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes)) * 100'
      ),
      queryInstant(
        baseUrl,
        '(1 - (node_filesystem_avail_bytes{mountpoint="/"} / node_filesystem_size_bytes{mountpoint="/"})) * 100'
      ),
      queryInstant(baseUrl, 'probe_success{job="blackbox-http"}'),
      queryInstant(baseUrl, 'probe_duration_seconds{job="blackbox-http"} * 1000'),
      queryInstant(baseUrl, `ALERTS{alertstate="firing", namespace=~"${namespace}|"}`),
      queryInstant(
        baseUrl,
        `sum by (app) (up{job="shoploc-microservices", namespace="${namespace}"})`
      ),
      queryInstant(
        baseUrl,
        `sum by (pod) (kube_pod_container_status_restarts_total{namespace="${namespace}"})`
      ),
      queryInstant(
        baseUrl,
        `sum by (app) (rate(http_server_requests_seconds_count{namespace="${namespace}"}[5m]))`
      ),
      queryInstant(
        baseUrl,
        `sum by (app) (rate(http_server_requests_seconds_count{namespace="${namespace}", status=~"5.."}[5m]))`
      ),
      queryInstant(
        baseUrl,
        `histogram_quantile(0.95, sum by (app, le) (rate(http_server_requests_seconds_bucket{namespace="${namespace}"}[5m]))) * 1000`
      ),
      queryInstant(
        baseUrl,
        `(sum by (app) (jvm_memory_used_bytes{namespace="${namespace}", area="heap"}) / clamp_min(sum by (app) (jvm_memory_max_bytes{namespace="${namespace}", area="heap"}), 1)) * 100`
      ),
      queryInstant(baseUrl, `sum by (app) (hikaricp_connections_active{namespace="${namespace}"})`),
      queryInstant(
        baseUrl,
        `sum by (app) (hikaricp_connections_pending{namespace="${namespace}"})`
      ),
      queryRange(
        baseUrl,
        '100 - (avg(rate(node_cpu_seconds_total{mode="idle"}[5m])) * 100)',
        startSec,
        endSec,
        step
      ),
      queryRange(
        baseUrl,
        '(1 - (node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes)) * 100',
        startSec,
        endSec,
        step
      ),
      queryRange(
        baseUrl,
        `histogram_quantile(0.95, sum by (le) (rate(http_server_requests_seconds_bucket{namespace="${namespace}"}[5m]))) * 1000`,
        startSec,
        endSec,
        step
      ),
    ]);

    const probeLatencyMap = new Map<string, number>();
    for (const item of probeDurationVec) {
      if (item.metric.instance) {
        probeLatencyMap.set(item.metric.instance, Number(toNumber(item.value?.[1]).toFixed(1)));
      }
    }

    const probes: BlackboxProbeSummary[] = probesVec.map((item) => {
      const target = item.metric.instance || 'unknown';
      return {
        target,
        up: toNumber(item.value?.[1]) === 1,
        latencyMs: probeLatencyMap.get(target) ?? 0,
      };
    });

    const alerts: ActiveAlertSummary[] = alertsVec.map((item) => ({
      name: item.metric.alertname || 'Alert',
      severity: item.metric.severity || 'warning',
      summary: item.metric.summary || item.metric.alertname || 'Alerte active',
    }));

    const mapByApp = (vec: PromVectorResult[]): Map<string, number> => {
      const m = new Map<string, number>();
      for (const r of vec) {
        if (r.metric.app) m.set(r.metric.app, toNumber(r.value?.[1]));
      }
      return m;
    };

    const upMap = mapByApp(upVec);
    const rpsMap = mapByApp(rpsVec);
    const errMap = mapByApp(err5xxVec);
    const p95Map = mapByApp(p95Vec);
    const heapMap = mapByApp(heapVec);
    const hikariActMap = mapByApp(hikariActiveVec);
    const hikariPenMap = mapByApp(hikariPendingVec);

    const services: ServiceMetricSummary[] = KNOWN_SERVICES.map((name) => {
      const rps = rpsMap.get(name) ?? 0;
      const err5xx = errMap.get(name) ?? 0;
      let restarts = 0;
      for (const r of restartsVec) {
        if (r.metric.pod?.startsWith(name)) {
          restarts += toNumber(r.value?.[1]);
        }
      }
      return {
        name,
        up: (upMap.get(name) ?? 0) >= 1,
        podsReady: Math.round(upMap.get(name) ?? 0),
        restarts: Math.round(restarts),
        rps: Number(rps.toFixed(2)),
        errorRate5xx: rps > 0 ? Number(((err5xx / rps) * 100).toFixed(2)) : 0,
        latencyP95Ms: Number((p95Map.get(name) ?? 0).toFixed(1)),
        jvmHeapPercent: Number((heapMap.get(name) ?? 0).toFixed(1)),
        hikariActive: Math.round(hikariActMap.get(name) ?? 0),
        hikariPending: Math.round(hikariPenMap.get(name) ?? 0),
      };
    });

    const cpuValues = cpuRange[0]?.values ?? [];
    const memMap = new Map<number, number>(
      (memRange[0]?.values ?? []).map(([ts, v]) => [ts, toNumber(v)])
    );
    const p95TimeMap = new Map<number, number>(
      (p95Range[0]?.values ?? []).map(([ts, v]) => [ts, toNumber(v)])
    );

    const series: MonitoringTimePoint[] = cpuValues.map(([ts, v]) => ({
      timestamp: new Date(ts * 1000).toISOString(),
      cpuPercent: Number(toNumber(v).toFixed(1)),
      memoryPercent: Number((memMap.get(ts) ?? 0).toFixed(1)),
      latencyP95Ms: Number((p95TimeMap.get(ts) ?? 0).toFixed(1)),
    }));

    const snapshot: MonitoringSnapshot = {
      env,
      namespace,
      window,
      collectedAt: new Date().toISOString(),
      prometheusAvailable: true,
      node: {
        cpuPercent: Number(toNumber(nodeCpuVec[0]?.value?.[1]).toFixed(1)),
        memoryPercent: Number(toNumber(nodeMemVec[0]?.value?.[1]).toFixed(1)),
        diskPercent: Number(toNumber(nodeDiskVec[0]?.value?.[1]).toFixed(1)),
      },
      probes,
      alerts,
      services,
      series,
    };

    snapshotCache.set(cacheKey, {
      expiresAt: Date.now() + CACHE_TTL_MS,
      data: snapshot,
    });
    return snapshot;
  } catch {
    return buildEmptySnapshot(env, namespace, window);
  }
}
