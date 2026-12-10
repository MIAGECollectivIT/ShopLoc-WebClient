import { Button } from '@/components/ui/button';
import { PageNumberInput } from '@/components/PageNumberInput';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { CATALOG_GRID_COLUMNS, ROWS_PER_PAGE_OPTIONS } from '@/types/pagination';

export interface CatalogPaginationBarProps {
  /** 0-based current page index */
  page: number;
  totalPages: number;
  totalElements: number;
  rowsPerPage: number;
  isLoading?: boolean;
  itemLabel?: string;
  /** Number of cards per row (defaults to 3; set to 1 for single-column order lists). */
  columns?: number;
  /** Selectable row counts in the dropdown (defaults to 3..10). */
  rowsOptions?: number[];
  /** Custom label before the dropdown. */
  selectorLabel?: string;
  /** Unit label inside each dropdown option when columns === 1 (e.g. "commandes"). */
  optionUnitLabel?: string;
  onPageChange: (nextPage: number) => void;
  onRowsPerPageChange: (rows: number) => void;
}

const SELECT_CLASS =
  'h-8 text-xs px-2.5 py-1 rounded-md border border-border bg-background text-foreground shadow-xs focus:ring-1 focus:ring-ring outline-none cursor-pointer';

export function CatalogPaginationBar({
  page,
  totalPages,
  totalElements,
  rowsPerPage,
  isLoading = false,
  itemLabel = 'éléments',
  columns = CATALOG_GRID_COLUMNS,
  rowsOptions = ROWS_PER_PAGE_OPTIONS,
  selectorLabel,
  optionUnitLabel = 'lignes',
  onPageChange,
  onRowsPerPageChange,
}: CatalogPaginationBarProps) {
  const safeTotalPages = Math.max(1, totalPages);
  const currentPageDisplay = Math.min(safeTotalPages, page + 1);
  const isFirstPage = page <= 0;
  const isLastPage = page >= safeTotalPages - 1;
  const resolvedSelectorLabel = selectorLabel ?? (columns === 1 ? 'Par page :' : 'Lignes / page :');

  return (
    <nav
      aria-label="Pagination du catalogue"
      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-muted/40 px-4 py-3 rounded-xl border border-border text-xs"
    >
      {/* Left: total pages & items info */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground">
        <span className="font-medium text-foreground">
          {safeTotalPages} {safeTotalPages > 1 ? 'pages' : 'page'}
        </span>
        <span aria-hidden="true" className="text-border">
          •
        </span>
        <span>
          {totalElements} {itemLabel}
        </span>
      </div>

      {/* Center: Previous / Current of Max / Next */}
      <div className="flex items-center justify-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onPageChange(page - 1)}
          disabled={isLoading || isFirstPage}
          className="h-8 px-2.5 text-xs gap-1"
          aria-label="Page précédente"
        >
          <ChevronLeft className="size-3.5" />
          <span>Précédent</span>
        </Button>

        <PageNumberInput
          currentPage={currentPageDisplay}
          totalPages={safeTotalPages}
          disabled={isLoading}
          separator="/"
          onPageSelect={(targetOneBased) => onPageChange(targetOneBased - 1)}
        />

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onPageChange(page + 1)}
          disabled={isLoading || isLastPage}
          className="h-8 px-2.5 text-xs gap-1"
          aria-label="Page suivante"
        >
          <span>Suivant</span>
          <ChevronRight className="size-3.5" />
        </Button>
      </div>

      {/* Right: rows/items per page selector */}
      <div className="flex items-center justify-end gap-2">
        <label className="text-muted-foreground whitespace-nowrap">
          {resolvedSelectorLabel}
          <select
            value={rowsPerPage}
            onChange={(e) => onRowsPerPageChange(Number(e.target.value))}
            disabled={isLoading}
            className={`${SELECT_CLASS} ml-2`}
            aria-label={resolvedSelectorLabel}
          >
            {rowsOptions.map((rows) => (
              <option key={rows} value={rows}>
                {columns > 1 ? `${rows} lignes (${rows * columns})` : `${rows} ${optionUnitLabel}`}
              </option>
            ))}
          </select>
        </label>
      </div>
    </nav>
  );
}
