import * as React from 'react';
import {
  CATALOG_GRID_COLUMNS,
  DEFAULT_ROWS_PER_PAGE,
  MAX_ROWS_PER_PAGE,
  MIN_ROWS_PER_PAGE,
  rowsToPageSize,
  type PageResponse,
} from '@/types/pagination';
import { toast } from '@/lib/toast';
import { getErrorMessage } from '@/lib/errors';

const PREFETCH_CACHE_TTL_MS = 60_000;
const PREFETCH_CACHE_MAX_ENTRIES = 20;

interface CachedPageEntry<T> {
  response: PageResponse<T>;
  expiresAt: number;
}

interface LoadedPageMeta {
  filterKey: string;
  pageSize: number;
  page: number;
  totalPages: number;
}

export interface UsePaginatedListOptions<T> {
  fetchPage: (page: number, size: number) => Promise<PageResponse<T>>;
  filterKey: string;
  initialPage?: PageResponse<T> | null;
  initialFilterKey?: string;
  initialError?: string | null;
  defaultRowsPerPage?: number;
  columns?: number;
  minRowsPerPage?: number;
  maxRowsPerPage?: number;
  enabled?: boolean;
  /** Automatically prefetch page + 1 in the background after the current page loads (default: true). */
  prefetchNextPage?: boolean;
  onPageLoaded?: (items: T[], page: number) => void;
}

export interface UsePaginatedListResult<T> {
  items: T[];
  page: number;
  rowsPerPage: number;
  pageSize: number;
  totalElements: number;
  totalPages: number;
  isLoading: boolean;
  error: string | null;
  setPage: (nextPage: number) => void;
  setRowsPerPage: (rows: number) => void;
  retry: () => void;
}

function makeCacheKey(filterKey: string, pageSize: number, targetPage: number): string {
  return `${filterKey}::${pageSize}::${targetPage}`;
}

export function usePaginatedList<T>({
  fetchPage,
  filterKey,
  initialPage = null,
  initialFilterKey,
  initialError: ssrError = null,
  defaultRowsPerPage = DEFAULT_ROWS_PER_PAGE,
  columns = CATALOG_GRID_COLUMNS,
  minRowsPerPage = MIN_ROWS_PER_PAGE,
  maxRowsPerPage = MAX_ROWS_PER_PAGE,
  enabled = true,
  prefetchNextPage = true,
  onPageLoaded,
}: UsePaginatedListOptions<T>): UsePaginatedListResult<T> {
  const [page, setPageState] = React.useState<number>(() => initialPage?.page ?? 0);
  const [rowsPerPage, setRowsPerPageState] = React.useState<number>(defaultRowsPerPage);
  const pageSize = rowsToPageSize(rowsPerPage, columns, minRowsPerPage, maxRowsPerPage);

  const canHydrateInitial =
    Boolean(initialPage) &&
    (initialFilterKey === undefined || filterKey === initialFilterKey) &&
    page === (initialPage?.page ?? 0) &&
    pageSize === (initialPage?.size ?? pageSize);

  const [items, setItems] = React.useState<T[]>(() =>
    canHydrateInitial && initialPage ? initialPage.content : []
  );
  const [totalElements, setTotalElements] = React.useState<number>(() =>
    canHydrateInitial && initialPage ? initialPage.totalElements : 0
  );
  const [totalPages, setTotalPages] = React.useState<number>(() =>
    canHydrateInitial && initialPage ? initialPage.totalPages : 0
  );
  const [isLoading, setIsLoading] = React.useState<boolean>(() =>
    canHydrateInitial || Boolean(ssrError) ? false : enabled
  );
  const [error, setError] = React.useState<string | null>(ssrError);
  const [loadedMeta, setLoadedMeta] = React.useState<LoadedPageMeta | null>(() =>
    canHydrateInitial && initialPage
      ? {
          filterKey,
          pageSize,
          page: initialPage.page,
          totalPages: initialPage.totalPages,
        }
      : null
  );

  const generationRef = React.useRef<number>(0);
  const cacheEpochRef = React.useRef<number>(0);
  const hydratedOnceRef = React.useRef<boolean>(canHydrateInitial || Boolean(ssrError));
  const prevFilterKeyRef = React.useRef<string>(filterKey);

  // Per-hook cache & in-flight prefetch deduplication map
  const pageCacheRef = React.useRef<Map<string, CachedPageEntry<T>>>(new Map());
  const inFlightPrefetchRef = React.useRef<Map<string, Promise<PageResponse<T>>>>(new Map());

  const fetchPageRef = React.useRef(fetchPage);
  const onPageLoadedRef = React.useRef(onPageLoaded);

  React.useEffect(() => {
    fetchPageRef.current = fetchPage;
    onPageLoadedRef.current = onPageLoaded;
  });

  const readCachedPage = React.useCallback((cacheKey: string): PageResponse<T> | null => {
    const entry = pageCacheRef.current.get(cacheKey);
    if (!entry) return null;
    if (entry.expiresAt <= Date.now()) {
      pageCacheRef.current.delete(cacheKey);
      return null;
    }
    return entry.response;
  }, []);

  const writeCachedPage = React.useCallback((cacheKey: string, response: PageResponse<T>) => {
    if (pageCacheRef.current.size >= PREFETCH_CACHE_MAX_ENTRIES) {
      const oldestKey = pageCacheRef.current.keys().next().value;
      if (oldestKey !== undefined) {
        pageCacheRef.current.delete(oldestKey);
      }
    }
    pageCacheRef.current.set(cacheKey, {
      response,
      expiresAt: Date.now() + PREFETCH_CACHE_TTL_MS,
    });
  }, []);

  const applyPageResponse = React.useCallback(
    (
      response: PageResponse<T>,
      targetFilterKey: string,
      targetPage: number,
      targetSize: number
    ) => {
      const content = Array.isArray(response.content) ? response.content : [];
      const computedTotal =
        typeof response.totalElements === 'number' ? response.totalElements : content.length;
      const computedTotalPages =
        typeof response.totalPages === 'number'
          ? response.totalPages
          : Math.ceil(computedTotal / targetSize);

      setItems(content);
      setTotalElements(computedTotal);
      setTotalPages(computedTotalPages);
      setError(null);
      setIsLoading(false);
      setLoadedMeta({
        filterKey: targetFilterKey,
        pageSize: targetSize,
        page: targetPage,
        totalPages: computedTotalPages,
      });
      onPageLoadedRef.current?.(content, targetPage);
    },
    []
  );

  const executeFetch = React.useCallback(
    async (
      targetFilterKey: string,
      targetPage: number,
      targetSize: number,
      bypassCache = false
    ) => {
      const activeGeneration = generationRef.current + 1;
      generationRef.current = activeGeneration;

      const cacheKey = makeCacheKey(targetFilterKey, targetSize, targetPage);

      if (!bypassCache) {
        const cached = readCachedPage(cacheKey);
        if (cached) {
          applyPageResponse(cached, targetFilterKey, targetPage, targetSize);
          return;
        }
      } else {
        pageCacheRef.current.delete(cacheKey);
      }

      setIsLoading(true);
      setError(null);

      try {
        // Reuse an already in-flight prefetch request for the same page if present
        const inFlight = !bypassCache ? inFlightPrefetchRef.current.get(cacheKey) : undefined;
        const response = await (inFlight ?? fetchPageRef.current(targetPage, targetSize));
        if (generationRef.current !== activeGeneration) {
          return;
        }

        writeCachedPage(cacheKey, response);
        applyPageResponse(response, targetFilterKey, targetPage, targetSize);
      } catch (err: unknown) {
        if (generationRef.current !== activeGeneration) {
          return;
        }
        const message = getErrorMessage(err, 'Erreur lors du chargement des données.');
        setItems([]);
        setTotalElements(0);
        setTotalPages(0);
        setLoadedMeta(null);
        setError(message);
        setIsLoading(false);
        toast.error(message, {
          id: `paginated-load-error-${targetFilterKey}`,
          action: {
            label: 'Réessayer',
            onClick: () => void executeFetch(targetFilterKey, targetPage, targetSize, true),
          },
        });
      }
    },
    [applyPageResponse, readCachedPage, writeCachedPage]
  );

  // Fetch when filterKey, page, pageSize, or enabled changes
  React.useEffect(() => {
    if (!enabled) {
      setIsLoading(false);
      return;
    }

    // If filters changed while not on page 0, reset to page 0 first
    if (prevFilterKeyRef.current !== filterKey) {
      prevFilterKeyRef.current = filterKey;
      cacheEpochRef.current += 1;
      pageCacheRef.current.clear();
      inFlightPrefetchRef.current.clear();
      if (page !== 0) {
        setPageState(0);
        return;
      }
    }

    if (hydratedOnceRef.current) {
      hydratedOnceRef.current = false;
      if (canHydrateInitial && initialPage) {
        writeCachedPage(makeCacheKey(filterKey, pageSize, initialPage.page), initialPage);
        onPageLoadedRef.current?.(initialPage.content, initialPage.page);
      } else if (ssrError) {
        toast.error(ssrError, {
          id: `paginated-load-error-${filterKey}`,
          action: {
            label: 'Réessayer',
            onClick: () => void executeFetch(filterKey, page, pageSize, true),
          },
        });
      }
      return;
    }

    void executeFetch(filterKey, page, pageSize);
  }, [
    filterKey,
    page,
    pageSize,
    enabled,
    executeFetch,
    canHydrateInitial,
    initialPage,
    ssrError,
    writeCachedPage,
  ]);

  // Silently prefetch page + 1 in the background once the current page is loaded
  React.useEffect(() => {
    if (!enabled || !prefetchNextPage || isLoading || error || !loadedMeta) {
      return;
    }
    if (
      loadedMeta.filterKey !== filterKey ||
      loadedMeta.pageSize !== pageSize ||
      loadedMeta.page !== page
    ) {
      return;
    }

    const nextPage = page + 1;
    if (nextPage >= loadedMeta.totalPages) {
      return;
    }

    const nextCacheKey = makeCacheKey(filterKey, pageSize, nextPage);
    if (readCachedPage(nextCacheKey) || inFlightPrefetchRef.current.has(nextCacheKey)) {
      return;
    }

    const prefetchEpoch = cacheEpochRef.current;
    const promise = fetchPageRef.current(nextPage, pageSize);
    inFlightPrefetchRef.current.set(nextCacheKey, promise);

    void promise
      .then((response) => {
        if (cacheEpochRef.current === prefetchEpoch) {
          writeCachedPage(nextCacheKey, response);
        }
      })
      .catch(() => {
        // Silent background prefetch failure: normal fetch will handle errors on navigation
      })
      .finally(() => {
        if (inFlightPrefetchRef.current.get(nextCacheKey) === promise) {
          inFlightPrefetchRef.current.delete(nextCacheKey);
        }
      });
  }, [
    enabled,
    prefetchNextPage,
    isLoading,
    error,
    loadedMeta,
    filterKey,
    pageSize,
    page,
    readCachedPage,
    writeCachedPage,
  ]);

  const setPage = React.useCallback(
    (nextPage: number) => {
      const maxIndex = Math.max(0, totalPages - 1);
      const clamped = Math.min(maxIndex, Math.max(0, nextPage));
      setPageState(clamped);
    },
    [totalPages]
  );

  const setRowsPerPage = React.useCallback((rows: number) => {
    cacheEpochRef.current += 1;
    pageCacheRef.current.clear();
    inFlightPrefetchRef.current.clear();
    setRowsPerPageState(rows);
    setPageState(0);
  }, []);

  const retry = React.useCallback(() => {
    if (!enabled) return;
    void executeFetch(filterKey, page, pageSize, true);
  }, [enabled, executeFetch, filterKey, page, pageSize]);

  return {
    items,
    page,
    rowsPerPage,
    pageSize,
    totalElements,
    totalPages,
    isLoading,
    error,
    setPage,
    setRowsPerPage,
    retry,
  };
}
