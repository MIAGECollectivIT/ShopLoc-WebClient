export const CATALOG_GRID_COLUMNS = 3;
export const SINGLE_COLUMN_GRID = 1;

export const MIN_ROWS_PER_PAGE = 3;
export const MAX_ROWS_PER_PAGE = 10;
export const DEFAULT_ROWS_PER_PAGE = 5;

export const ROWS_PER_PAGE_OPTIONS = Array.from(
  { length: MAX_ROWS_PER_PAGE - MIN_ROWS_PER_PAGE + 1 },
  (_, index) => MIN_ROWS_PER_PAGE + index
);

/** Single-column order list pagination defaults (1 order per row -> fewer items per page). */
export const MIN_ORDERS_PER_PAGE = 3;
export const MAX_ORDERS_PER_PAGE = 10;
export const DEFAULT_ORDERS_PER_PAGE = 5;

export const ORDERS_PER_PAGE_OPTIONS = Array.from(
  { length: MAX_ORDERS_PER_PAGE - MIN_ORDERS_PER_PAGE + 1 },
  (_, index) => MIN_ORDERS_PER_PAGE + index
);

/** Default items per page on 3-column grids: 5 rows × 3 columns = 15 items. */
export const CATALOG_PAGE_SIZE = DEFAULT_ROWS_PER_PAGE * CATALOG_GRID_COLUMNS;

export function rowsToPageSize(
  rows: number,
  columns: number = CATALOG_GRID_COLUMNS,
  minRows: number = MIN_ROWS_PER_PAGE,
  maxRows: number = MAX_ROWS_PER_PAGE
): number {
  const clamped = Math.min(maxRows, Math.max(minRows, Math.round(rows)));
  return clamped * Math.max(1, Math.round(columns));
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
