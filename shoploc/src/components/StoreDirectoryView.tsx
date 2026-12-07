import * as React from 'react';
import { Store as StoreIcon, AlertCircle, Search } from 'lucide-react';
import type { Store } from '@/types/store';
import type { PageResponse } from '@/types/pagination';
import { getStoresPage, getStoreCategories } from '@/lib/api';
import { usePaginatedList } from '@/hooks/usePaginatedList';
import { StoreCard } from '@/components/StoreCard';
import { StoreSearchBar } from '@/components/StoreSearchBar';
import { CatalogPaginationBar } from '@/components/CatalogPaginationBar';
import { Button } from '@/components/ui/button';

export interface StoreDirectoryViewProps {
  initialPage?: PageResponse<Store> | null;
  initialCategories?: string[];
  initialError?: string | null;
}

const DEFAULT_FILTER_KEY = JSON.stringify({ query: '', category: 'ALL', sort: 'default' });

function StoreSkeletonGrid({ count }: { count: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="border border-border rounded-xl p-4 space-y-3 bg-card animate-pulse"
        >
          <div className="aspect-4/3 bg-muted rounded-lg" />
          <div className="h-4 bg-muted rounded w-3/4" />
          <div className="h-3 bg-muted rounded w-1/2" />
          <div className="h-9 bg-muted rounded" />
        </div>
      ))}
    </div>
  );
}

/**
 * Interactive store directory component with server-side pagination (5 rows × 3 columns by default,
 * customizable from 3 to 10 rows per page, with identical pagination bars above and below the grid).
 */
export function StoreDirectoryView({
  initialPage = null,
  initialCategories = [],
  initialError = null,
}: StoreDirectoryViewProps) {
  const [searchQuery, setSearchQuery] = React.useState<string>('');
  const [debouncedQuery, setDebouncedQuery] = React.useState<string>('');
  const [selectedCategory, setSelectedCategory] = React.useState<string>('ALL');
  const [sortBy, setSortBy] = React.useState<'default' | 'name-asc' | 'name-desc' | 'category'>(
    'default'
  );
  const [categories, setCategories] = React.useState<string[]>(initialCategories);
  const listTopRef = React.useRef<HTMLDivElement | null>(null);

  // Debounce search query by 300ms before calling backend
  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Fallback client load of categories if SSR did not provide them
  React.useEffect(() => {
    if (categories.length > 0) return;
    let isMounted = true;
    getStoreCategories()
      .then((fetched) => {
        if (isMounted && fetched.length > 0) {
          setCategories(fetched);
        }
      })
      .catch(() => {
        // Fallback: derive from currently loaded page below
      });
    return () => {
      isMounted = false;
    };
  }, [categories.length]);

  const filterKey = React.useMemo(
    () =>
      JSON.stringify({
        query: debouncedQuery,
        category: selectedCategory,
        sort: sortBy,
      }),
    [debouncedQuery, selectedCategory, sortBy]
  );

  const fetchStoresPage = React.useCallback(
    (targetPage: number, targetSize: number) =>
      getStoresPage({
        page: targetPage,
        size: targetSize,
        query: debouncedQuery || undefined,
        category: selectedCategory !== 'ALL' ? selectedCategory : undefined,
        sort: sortBy,
      }),
    [debouncedQuery, selectedCategory, sortBy]
  );

  const {
    items: stores,
    page,
    rowsPerPage,
    pageSize,
    totalElements,
    totalPages,
    isLoading,
    error: fetchError,
    setPage,
    setRowsPerPage,
    retry,
  } = usePaginatedList<Store>({
    fetchPage: fetchStoresPage,
    filterKey,
    initialPage,
    initialFilterKey: DEFAULT_FILTER_KEY,
    initialError,
  });

  const handleBottomPageChange = React.useCallback(
    (nextPage: number) => {
      setPage(nextPage);
      listTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    [setPage]
  );

  const availableCategories = React.useMemo(() => {
    const categorySet = new Set<string>(categories);
    for (const s of stores) {
      if (s.category && s.category.trim()) {
        categorySet.add(s.category.trim());
      }
    }
    return Array.from(categorySet).sort((a, b) =>
      a.localeCompare(b, 'fr', { sensitivity: 'base' })
    );
  }, [categories, stores]);

  const hasActiveFilters =
    searchQuery.trim().length > 0 || selectedCategory !== 'ALL' || sortBy !== 'default';

  const handleResetFilters = () => {
    setSearchQuery('');
    setDebouncedQuery('');
    setSelectedCategory('ALL');
    setSortBy('default');
  };

  const showPaginationBars = !fetchError && (totalElements > 0 || isLoading);

  return (
    <div className="space-y-6">
      <StoreSearchBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        availableCategories={availableCategories}
        selectedCategory={selectedCategory}
        onCategoryChange={setSelectedCategory}
        sortBy={sortBy}
        onSortByChange={setSortBy}
        onResetFilters={handleResetFilters}
        hasActiveFilters={hasActiveFilters}
      />

      <div ref={listTopRef} className="space-y-6 scroll-mt-4">
        {showPaginationBars && (
          <CatalogPaginationBar
            page={page}
            totalPages={totalPages}
            totalElements={totalElements}
            rowsPerPage={rowsPerPage}
            isLoading={isLoading}
            itemLabel="commerces"
            onPageChange={setPage}
            onRowsPerPageChange={setRowsPerPage}
          />
        )}

        {fetchError && (
          <div className="p-8 text-center bg-card border border-destructive/20 rounded-xl space-y-3">
            <AlertCircle className="size-8 text-destructive mx-auto" />
            <p className="text-sm font-medium text-destructive">{fetchError}</p>
            <Button variant="outline" size="sm" onClick={retry}>
              Réessayer
            </Button>
          </div>
        )}

        {isLoading ? (
          <StoreSkeletonGrid count={pageSize} />
        ) : !fetchError && stores.length === 0 && !hasActiveFilters ? (
          <div className="p-12 text-center bg-card border border-border rounded-xl space-y-4">
            <StoreIcon className="size-10 text-muted-foreground mx-auto stroke-1" />
            <h3 className="text-base font-semibold text-foreground">Aucun commerçant disponible</h3>
            <p className="text-xs text-muted-foreground max-w-sm mx-auto">
              Il n'y a pour le moment aucun commerce partenaire enregistré dans votre municipalité.
            </p>
          </div>
        ) : !fetchError && stores.length === 0 ? (
          <div className="p-10 text-center bg-card border border-border rounded-xl space-y-2">
            <Search className="size-8 text-muted-foreground mx-auto" />
            <h4 className="text-sm font-medium text-foreground">Aucun commerce ne correspond</h4>
            <p className="text-xs text-muted-foreground">
              Ajustez vos filtres de recherche ou sélectionnez une autre catégorie.
            </p>
            <Button variant="outline" size="sm" onClick={handleResetFilters}>
              Réinitialiser les filtres
            </Button>
          </div>
        ) : !fetchError ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5">
            {stores.map((store) => (
              <StoreCard key={store.uid} store={store} />
            ))}
          </div>
        ) : null}

        {showPaginationBars && (
          <CatalogPaginationBar
            page={page}
            totalPages={totalPages}
            totalElements={totalElements}
            rowsPerPage={rowsPerPage}
            isLoading={isLoading}
            itemLabel="commerces"
            onPageChange={handleBottomPageChange}
            onRowsPerPageChange={setRowsPerPage}
          />
        )}
      </div>
    </div>
  );
}
