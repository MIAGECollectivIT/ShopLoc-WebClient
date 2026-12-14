import * as React from 'react';
import {
  CATALOG_GRID_COLUMNS,
  DEFAULT_ROWS_PER_PAGE,
  MAX_ROWS_PER_PAGE,
  MIN_ROWS_PER_PAGE,
  rowsToPageSize,
} from '@/types/pagination';

export interface UseClientPaginatedListOptions {
  filterKey?: string;
  defaultRowsPerPage?: number;
  columns?: number;
  minRowsPerPage?: number;
  maxRowsPerPage?: number;
}

export interface UseClientPaginatedListResult<T> {
  items: T[];
  page: number;
  rowsPerPage: number;
  pageSize: number;
  totalElements: number;
  totalPages: number;
  setPage: (nextPage: number) => void;
  setRowsPerPage: (rows: number) => void;
}

/**
 * Client-side pagination slice hook matching the exact interface of usePaginatedList.
 * Useful for merchant management dashboards that compute global KPI counts and apply
 * live local CRUD mutations while displaying paginated slices.
 */
export function useClientPaginatedList<T>(
  allItems: T[],
  {
    filterKey = '',
    defaultRowsPerPage = DEFAULT_ROWS_PER_PAGE,
    columns = CATALOG_GRID_COLUMNS,
    minRowsPerPage = MIN_ROWS_PER_PAGE,
    maxRowsPerPage = MAX_ROWS_PER_PAGE,
  }: UseClientPaginatedListOptions = {}
): UseClientPaginatedListResult<T> {
  const [page, setPageState] = React.useState<number>(0);
  const [rowsPerPage, setRowsPerPageState] = React.useState<number>(defaultRowsPerPage);
  const pageSize = rowsToPageSize(rowsPerPage, columns, minRowsPerPage, maxRowsPerPage);

  const totalElements = allItems.length;
  const totalPages = totalElements > 0 ? Math.ceil(totalElements / pageSize) : 0;

  // Reset to page 0 when filters change
  const prevFilterKeyRef = React.useRef<string>(filterKey);
  React.useEffect(() => {
    if (prevFilterKeyRef.current !== filterKey) {
      prevFilterKeyRef.current = filterKey;
      setPageState(0);
    }
  }, [filterKey]);

  // Clamp page index if deletions shrink totalPages below the current page
  const safePage = totalPages === 0 ? 0 : Math.min(page, totalPages - 1);
  React.useEffect(() => {
    if (safePage !== page) {
      setPageState(safePage);
    }
  }, [safePage, page]);

  const items = React.useMemo(() => {
    const start = safePage * pageSize;
    return allItems.slice(start, start + pageSize);
  }, [allItems, safePage, pageSize]);

  const setPage = React.useCallback(
    (nextPage: number) => {
      const maxIndex = Math.max(0, totalPages - 1);
      setPageState(Math.min(maxIndex, Math.max(0, nextPage)));
    },
    [totalPages]
  );

  const setRowsPerPage = React.useCallback((rows: number) => {
    setRowsPerPageState(rows);
    setPageState(0);
  }, []);

  return {
    items,
    page: safePage,
    rowsPerPage,
    pageSize,
    totalElements,
    totalPages,
    setPage,
    setRowsPerPage,
  };
}
