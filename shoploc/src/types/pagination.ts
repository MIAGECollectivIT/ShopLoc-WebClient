export const CATALOG_GRID_COLUMNS = 3;

export const MIN_ROWS_PER_PAGE = 3;
export const MAX_ROWS_PER_PAGE = 10;
export const DEFAULT_ROWS_PER_PAGE = 5;

export const ROWS_PER_PAGE_OPTIONS = Array.from(
  { length: MAX_ROWS_PER_PAGE - MIN_ROWS_PER_PAGE + 1 },
  (_, index) => MIN_ROWS_PER_PAGE + index
);

/** Default items per page: 5 rows × 3 columns = 15 items. */
export const CATALOG_PAGE_SIZE = DEFAULT_ROWS_PER_PAGE * CATALOG_GRID_COLUMNS;

export function rowsToPageSize(rows: number): number {
  const clamped = Math.min(MAX_ROWS_PER_PAGE, Math.max(MIN_ROWS_PER_PAGE, Math.round(rows)));
  return clamped * CATALOG_GRID_COLUMNS;
}

export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}
