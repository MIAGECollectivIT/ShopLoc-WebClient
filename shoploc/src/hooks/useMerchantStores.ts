import * as React from 'react';
import type { StoreResponse } from '@/types/store';
import { getMyStores } from '@/lib/api';
import { getErrorMessage } from '@/lib/errors';

export interface UseMerchantStoresResult {
  stores: StoreResponse[];
  selectedStoreUid: string;
  setSelectedStoreUid: (uid: string) => void;
  selectedStore: StoreResponse | null;
  isLoading: boolean;
  error: string | null;
}

/**
 * Shared hook to load the authenticated merchant's owned stores and manage store selection
 * across global modals (DRY).
 */
export function useMerchantStores(enabled: boolean): UseMerchantStoresResult {
  const [stores, setStores] = React.useState<StoreResponse[]>([]);
  const [selectedStoreUid, setSelectedStoreUid] = React.useState<string>('');
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!enabled) return;
    let active = true;
    setIsLoading(true);
    setError(null);

    getMyStores()
      .then((list) => {
        if (!active) return;
        setStores(list);
        if (list.length > 0) {
          setSelectedStoreUid((prev) =>
            prev && list.some((s) => s.uid === prev) ? prev : list[0].uid
          );
        }
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(getErrorMessage(err, 'Impossible de charger vos commerces.'));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [enabled]);

  const selectedStore = React.useMemo(
    () => stores.find((s) => s.uid === selectedStoreUid) ?? null,
    [stores, selectedStoreUid]
  );

  return {
    stores,
    selectedStoreUid,
    setSelectedStoreUid,
    selectedStore,
    isLoading,
    error,
  };
}
