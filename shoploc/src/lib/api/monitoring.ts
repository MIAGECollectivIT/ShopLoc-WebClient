import type { MonitoringEnv, MonitoringSnapshot, MonitoringWindow } from '@/types/monitoring';
import { fetchWithTimeout } from './core';

export async function getAdminMonitoringSnapshot(
  env: MonitoringEnv = 'prod',
  window: MonitoringWindow = '1h'
): Promise<MonitoringSnapshot> {
  const params = new URLSearchParams({ env, window });
  const response = await fetchWithTimeout(`/api/admin/monitoring?${params.toString()}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw new Error(`Impossible de charger les métriques système (${response.status}).`);
  }

  return (await response.json()) as MonitoringSnapshot;
}
