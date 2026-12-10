import * as React from 'react';
import {
  CATALOG_GRID_COLUMNS,
  DEFAULT_ROWS_PER_PAGE,
  MAX_ROWS_PER_PAGE,
  MIN_ROWS_PER_PAGE,
  rowsToPageSize,
  type PageResponse,
} from '@/types/pagination';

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

  const generationRef = React.useRef<number>(0);
  const hydratedOnceRef = React.useRef<boolean>(canHydrateInitial || Boolean(ssrError));
  const prevFilterKeyRef = React.useRef<string>(filterKey);

  const fetchPageRef = React.useRef(fetchPage);
  const onPageLoadedRef = React.useRef(onPageLoaded);

  React.useEffect(() => {
    fetchPageRef.current = fetchPage;
    onPageLoadedRef.current = onPageLoaded;
  });

  const executeFetch = React.useCallback(async (targetPage: number, targetSize: number) => {
    const activeGeneration = generationRef.current + 1;
    generationRef.current = activeGeneration;

    setIsLoading(true);
    setError(null);

    try {
      const response = await fetchPageRef.current(targetPage, targetSize);
      if (generationRef.current !== activeGeneration) {
        return;
      }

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
      onPageLoadedRef.current?.(content, targetPage);
    } catch (err: unknown) {
      if (generationRef.current !== activeGeneration) {
        return;
      }
      setItems([]);
      setTotalElements(0);
      setTotalPages(0);
      setError(err instanceof Error ? err.message : 'Erreur lors du chargement des données.');
    } finally {
      if (generationRef.current === activeGeneration) {
        setIsLoading(false);
      }
    }
  }, []);

  // Fetch when filterKey, page, pageSize, or enabled changes
  React.useEffect(() => {
    if (!enabled) {
      setIsLoading(false);
      return;
    }

    // If filters changed while not on page 0, reset to page 0 first
    if (prevFilterKeyRef.current !== filterKey) {
      prevFilterKeyRef.current = filterKey;
      if (page !== 0) {
        setPageState(0);
        return;
      }
    }

    if (hydratedOnceRef.current) {
      hydratedOnceRef.current = false;
      if (canHydrateInitial && initialPage) {
        onPageLoadedRef.current?.(initialPage.content, initialPage.page);
      }
      return;
    }

    void executeFetch(page, pageSize);
  }, [filterKey, page, pageSize, enabled, executeFetch, canHydrateInitial, initialPage]);

  const setPage = React.useCallback(
    (nextPage: number) => {
      const maxIndex = Math.max(0, totalPages - 1);
      const clamped = Math.min(maxIndex, Math.max(0, nextPage));
      setPageState(clamped);
    },
    [totalPages]
  );

  const setRowsPerPage = React.useCallback((rows: number) => {
    setRowsPerPageState(rows);
    setPageState(0);
  }, []);

  const retry = React.useCallback(() => {
    if (!enabled) return;
    void executeFetch(page, pageSize);
  }, [enabled, executeFetch, page, pageSize]);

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
