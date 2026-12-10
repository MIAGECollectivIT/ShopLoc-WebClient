import * as React from 'react';
import { useAuth } from '@/lib/auth';
import { getStoresPage, getMyStoresPage } from '@/lib/api';
import { usePaginatedList } from '@/hooks/usePaginatedList';
import type { Store } from '@/types/store';
import { StoreCard } from '@/components/StoreCard';
import { CatalogPaginationBar } from '@/components/CatalogPaginationBar';
import { Button } from '@/components/ui/button';
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
} from '@/components/ui/empty';
import { ROUTES } from '@/config/routes';
import {
  Store as StoreIcon,
  PlusCircle,
  AlertCircle,
  ClipboardList,
  RefreshCw,
} from 'lucide-react';

export function MerchantStoresList() {
  const { user, role, isAuthenticated, isLoading: authLoading } = useAuth();
  const listTopRef = React.useRef<HTMLDivElement | null>(null);

  const filterKey = React.useMemo(
    () => `${role ?? 'NONE'}:${user?.id ?? 'anon'}`,
    [role, user?.id]
  );

  const fetchStoresPage = React.useCallback(
    async (targetPage: number, targetSize: number) => {
      if (role === 'ADMIN') {
        return getStoresPage({ page: targetPage, size: targetSize });
      }
      return getMyStoresPage({ page: targetPage, size: targetSize });
    },
    [role]
  );

  const {
    items: stores,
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
  } = usePaginatedList<Store>({
    fetchPage: fetchStoresPage,
    filterKey,
    enabled: !authLoading && isAuthenticated,
  });

  const handleBottomPageChange = React.useCallback(
    (nextPage: number) => {
      setPage(nextPage);
      listTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    [setPage]
  );

  if (authLoading) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between pb-2">
          <div className="h-4 bg-muted rounded w-32 animate-pulse" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-64 bg-muted/60 rounded-xl animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="border border-destructive/50 bg-destructive/10 p-4 text-destructive space-y-3 rounded-lg">
        <div className="flex items-center gap-2 font-medium">
          <AlertCircle className="size-4 shrink-0" />
          <p className="text-sm">{error}</p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={retry} className="gap-1.5">
          <RefreshCw className="size-3.5" />
          <span>Réessayer</span>
        </Button>
      </div>
    );
  }

  const showPaginationBars = totalElements > 0 || isLoading;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between pb-2">
        <p className="text-xs text-muted-foreground">
          {totalElements} établissement{totalElements > 1 ? 's' : ''} rattaché
          {totalElements > 1 ? 's' : ''} à votre compte
        </p>
        {role === 'ADMIN' && (
          <Button
            size="sm"
            render={<a href={ROUTES.createStore.path} />}
            className="gap-1.5 shadow-xs"
          >
            <PlusCircle className="size-4" />
            <span>Ajouter un établissement</span>
          </Button>
        )}
      </div>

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

        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {Array.from({ length: Math.min(pageSize, 15) }).map((_, i) => (
              <div key={i} className="h-64 bg-muted/60 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : stores.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {stores.map((store) => (
              <StoreCard
                key={store.uid}
                store={store}
                footerActions={
                  store.uid ? (
                    <>
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-1.5 text-xs"
                        render={<a href={ROUTES.storeOrders(store.uid)} />}
                      >
                        <ClipboardList className="size-3.5 text-primary" />
                        <span>Commandes</span>
                      </Button>
                      <Button
                        variant="default"
                        size="sm"
                        className="text-xs"
                        render={<a href={ROUTES.storeDetail(store.uid)} />}
                      >
                        Gérer
                      </Button>
                    </>
                  ) : undefined
                }
              />
            ))}
          </div>
        ) : (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <StoreIcon />
              </EmptyMedia>
              <EmptyTitle>Aucun commerce associé</EmptyTitle>
              <EmptyDescription>
                Vous n'avez pas encore d'établissement rattaché à votre compte commerçant. Veuillez
                contacter l'administration pour associer votre point de vente.
              </EmptyDescription>
            </EmptyHeader>
            {role === 'ADMIN' && (
              <div className="pt-2">
                <Button render={<a href={ROUTES.createStore.path} />} className="gap-2">
                  <PlusCircle className="size-4" />
                  <span>Créer un établissement</span>
                </Button>
              </div>
            )}
          </Empty>
        )}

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
