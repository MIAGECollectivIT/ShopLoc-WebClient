import type {
  BenchmarkPeriod,
  ProfitabilityPeriod,
  StoreBenchmarkResponse,
  StoreProfitabilityResponse,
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
