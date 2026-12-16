import type {
  AdminDecisionSupportResponse,
  AdminEconomicImpactResponse,
  BenchmarkPeriod,
  ProfitabilityPeriod,
  StoreBenchmarkResponse,
  StoreProfitabilityResponse,
  VfpStatusFilter,
} from '@/types/observability';
import { fetchWithTimeout, getApiEndpoint } from './core';

/**
 * Fetches the strictly anonymized sector loyalty benchmark for a given store.
 * Accessible exclusively to the store's MERCHANT owner or an ADMIN.
 */
export async function getStoreBenchmark(
  storeUid: string,
  period: BenchmarkPeriod = '90d',
  comparisonCategory?: string
): Promise<StoreBenchmarkResponse> {
  const params = new URLSearchParams({ period });
  if (comparisonCategory && comparisonCategory.trim() !== '') {
    params.set('comparisonCategory', comparisonCategory.trim());
  }
  const endpoint = getApiEndpoint(
    `/v1/observability/stores/${encodeURIComponent(storeUid)}/benchmark?${params.toString()}`
  );

  const response = await fetchWithTimeout(endpoint, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    let errorMessage = `Impossible de charger le benchmark sectoriel (${response.status}).`;
    try {
      const payload = (await response.json()) as { message?: string };
      if (payload?.message) {
        errorMessage = payload.message;
      }
    } catch {
      // keep default localized message
    }
    throw new Error(errorMessage);
  }

  return (await response.json()) as StoreBenchmarkResponse;
}

/**
 * Fetches the private merchant profitability dashboard for a given store (SLE-62 / SLE-332).
 * Accessible exclusively to the store's MERCHANT owner or an ADMIN.
 */
export async function getStoreProfitability(
  storeUid: string,
  period: ProfitabilityPeriod = 'month'
): Promise<StoreProfitabilityResponse> {
  const params = new URLSearchParams({ period });
  const endpoint = getApiEndpoint(
    `/v1/observability/stores/${encodeURIComponent(storeUid)}/profitability?${params.toString()}`
  );

  const response = await fetchWithTimeout(endpoint, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    let errorMessage = `Impossible de charger le tableau de bord de rentabilité (${response.status}).`;
    try {
      const payload = (await response.json()) as { message?: string };
      if (payload?.message) {
        errorMessage = payload.message;
      }
    } catch {
      // keep default localized message
    }
    throw new Error(errorMessage);
  }

  return (await response.json()) as StoreProfitabilityResponse;
}

export interface AdminEconomicImpactParams {
  from?: string;
  to?: string;
  category?: string;
  vfpStatus?: VfpStatusFilter;
}

export async function getAdminEconomicImpact(
  filters: AdminEconomicImpactParams = {}
): Promise<AdminEconomicImpactResponse> {
  const params = new URLSearchParams();
  if (filters.from) params.set('from', filters.from);
  if (filters.to) params.set('to', filters.to);
  if (filters.category) params.set('category', filters.category);
  if (filters.vfpStatus) params.set('vfpStatus', filters.vfpStatus);

  const query = params.toString();
  const endpoint = getApiEndpoint(
    `/v1/observability/admin/economic-impact${query ? `?${query}` : ''}`
  );
  const response = await fetchWithTimeout(endpoint, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    let errorMessage = `Impossible de charger le tableau de bord d'impact économique (${response.status}).`;
    try {
      const payload = (await response.json()) as { message?: string };
      if (payload?.message) errorMessage = payload.message;
    } catch {
      // keep default message
    }
    throw new Error(errorMessage);
  }

  return (await response.json()) as AdminEconomicImpactResponse;
}

export interface AdminDecisionSupportParams {
  from?: string;
  to?: string;
  category?: string;
}

export async function getAdminDecisionSupport(
  filters: AdminDecisionSupportParams = {}
): Promise<AdminDecisionSupportResponse> {
  const params = new URLSearchParams();
  if (filters.from) params.set('from', filters.from);
  if (filters.to) params.set('to', filters.to);
  if (filters.category) params.set('category', filters.category);

  const query = params.toString();
  const endpoint = getApiEndpoint(
    `/v1/observability/admin/decision-support${query ? `?${query}` : ''}`
  );
  const response = await fetchWithTimeout(endpoint, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    let errorMessage = `Impossible de charger le tableau de bord d'aide à la décision (${response.status}).`;
    try {
      const payload = (await response.json()) as { message?: string };
      if (payload?.message) errorMessage = payload.message;
    } catch {
      // keep default message
    }
    throw new Error(errorMessage);
  }

  return (await response.json()) as AdminDecisionSupportResponse;
}

export type CsvExportType = 'SALES' | 'SHOPS' | 'USERS' | 'TRANSACTIONS';
export type CsvSeparator = ';' | ',';

export interface AdminCsvExportParams {
  type: CsvExportType;
  from: string;
  to: string;
  separator?: CsvSeparator;
}

export async function downloadAdminCsvExport({
  type,
  from,
  to,
  separator = ';',
}: AdminCsvExportParams): Promise<string> {
  const params = new URLSearchParams({ type, from, to, separator });
  const endpoint = getApiEndpoint(`/v1/observability/admin/export/csv?${params.toString()}`);

  const response = await fetchWithTimeout(endpoint, {
    method: 'GET',
    headers: { Accept: 'text/csv; charset=utf-8' },
  });

  if (!response.ok) {
    throw new Error(`Impossible de générer l'export CSV (${response.status}).`);
  }

  const blob = await response.blob();
  const disposition = response.headers.get('Content-Disposition') ?? '';
  const match = disposition.match(/filename="?([^"]+)"?/i);
  const filename =
    match?.[1] ?? `shoploc-${type === 'USERS' ? 'users' : 'sales'}-${from}_${to}.csv`;

  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
  return filename;
}
