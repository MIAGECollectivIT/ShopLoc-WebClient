import * as React from 'react';
import type { MerchantStoreOrderResponse, StorePickupStatus } from '@/types/order';
import type { Store } from '@/types/store';
import { getMerchantStoreOrders } from '@/lib/api';
import { MerchantOrderCard, MerchantOrderCardSkeleton } from '@/components/MerchantOrderCard';
import { ValidateOrderPickupDialog } from '@/components/ValidateOrderPickupDialog';
import { ConfirmOrderPickupDialog } from '@/components/ConfirmOrderPickupDialog';
import { LookupOrderPickupDialog } from '@/components/LookupOrderPickupDialog';
import { CatalogPaginationBar } from '@/components/CatalogPaginationBar';
import { useClientPaginatedList } from '@/hooks/useClientPaginatedList';
import {
  DEFAULT_ORDERS_PER_PAGE,
  MAX_ORDERS_PER_PAGE,
  MIN_ORDERS_PER_PAGE,
  ORDERS_PER_PAGE_OPTIONS,
  SINGLE_COLUMN_GRID,
} from '@/types/pagination';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Clock,
  PackageCheck,
  QrCode,
  RefreshCw,
  Search,
  ShoppingBag,
  X,
} from 'lucide-react';

function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

type OrderFilterTab = StorePickupStatus | 'ALL';

export interface MerchantOrdersDashboardProps {
  store: Store;
  onPendingCountChange?: (count: number) => void;
}

export function MerchantOrdersDashboard({
  store,
  onPendingCountChange,
}: MerchantOrdersDashboardProps) {
  const [orders, setOrders] = React.useState<MerchantStoreOrderResponse[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [activeFilter, setActiveFilter] = React.useState<OrderFilterTab>('PENDING_PREPARATION');
  const [searchQuery, setSearchQuery] = React.useState('');

  const [dialogOrder, setDialogOrder] = React.useState<MerchantStoreOrderResponse | null>(null);
  const [isDialogOpen, setIsDialogOpen] = React.useState(false);

  const [confirmDialogOrder, setConfirmDialogOrder] =
    React.useState<MerchantStoreOrderResponse | null>(null);
  const [isConfirmDialogOpen, setIsConfirmDialogOpen] = React.useState(false);
  const [isLookupDialogOpen, setIsLookupDialogOpen] = React.useState(false);
  const [toastBanner, setToastBanner] = React.useState<string | null>(null);

  const isRevoked = store.status === 'REVOKED';

  const fetchStoreOrders = React.useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const data = await getMerchantStoreOrders(store.uid);
      setOrders(data);
      const pendingCount = data.filter((o) => o.pickupStatus === 'PENDING_PREPARATION').length;
      onPendingCountChange?.(pendingCount);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de charger les commandes Click & Collect de votre commerce.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [store.uid, onPendingCountChange]);

  React.useEffect(() => {
    void fetchStoreOrders();
  }, [fetchStoreOrders]);

  const showSuccessToast = React.useCallback((message: string) => {
    setToastBanner(message);
    window.setTimeout(() => {
      setToastBanner((current) => (current === message ? null : current));
    }, 5000);
  }, []);

  const counts = React.useMemo(() => {
    let pending = 0;
    let ready = 0;
    let pickedUp = 0;
    for (const o of orders) {
      if (o.pickupStatus === 'PENDING_PREPARATION') pending += 1;
      else if (o.pickupStatus === 'READY_FOR_PICKUP') ready += 1;
      else if (o.pickupStatus === 'PICKED_UP') pickedUp += 1;
    }
    return { pending, ready, pickedUp };
  }, [orders]);

  const filteredOrders = React.useMemo(() => {
    const q = normalizeSearchText(searchQuery);
    const matching = orders.filter((o) => {
      if (!q && activeFilter !== 'ALL' && o.pickupStatus !== activeFilter) return false;
      if (!q) return true;
      const inRef = normalizeSearchText(o.orderReference).includes(q);
      const inUid = normalizeSearchText(o.orderUid).includes(q);
      const inClient = normalizeSearchText(o.clientCode || '').includes(q);
      const email = o.customerEmail || '';
      const inEmail = normalizeSearchText(email).includes(q);
      const derivedCustomerName = email.includes('@')
        ? email.split('@')[0].replace(/[._-]+/g, ' ')
        : email;
      const inCustomerName = normalizeSearchText(derivedCustomerName).includes(q);
      const inItems = o.items.some((item) => normalizeSearchText(item.productName).includes(q));
      return inRef || inUid || inClient || inEmail || inCustomerName || inItems;
    });

    if (activeFilter === 'PENDING_PREPARATION' && !q) {
      return [...matching].sort(
        (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      );
    }
    if (activeFilter === 'READY_FOR_PICKUP') {
      return [...matching].sort((a, b) => {
        const da = a.pickupDeadline
          ? new Date(a.pickupDeadline).getTime()
          : Number.MAX_SAFE_INTEGER;
        const db = b.pickupDeadline
          ? new Date(b.pickupDeadline).getTime()
          : Number.MAX_SAFE_INTEGER;
        return da - db;
      });
    }
    return [...matching].sort(
      (a, b) =>
        new Date(b.pickedUpAt || b.createdAt).getTime() -
        new Date(a.pickedUpAt || a.createdAt).getTime()
    );
  }, [orders, activeFilter, searchQuery]);

  const listTopRef = React.useRef<HTMLDivElement | null>(null);
  const {
    items: paginatedOrders,
    page,
    rowsPerPage,
    totalElements: filteredTotalElements,
    totalPages,
    setPage,
    setRowsPerPage,
  } = useClientPaginatedList(filteredOrders, {
    filterKey: `${activeFilter}:${searchQuery.trim()}`,
    defaultRowsPerPage: DEFAULT_ORDERS_PER_PAGE,
    columns: SINGLE_COLUMN_GRID,
    minRowsPerPage: MIN_ORDERS_PER_PAGE,
    maxRowsPerPage: MAX_ORDERS_PER_PAGE,
  });

  const handleBottomPageChange = React.useCallback(
    (nextPage: number) => {
      setPage(nextPage);
      listTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    [setPage]
  );

  const showPaginationBars = !isLoading && !error && filteredTotalElements > 0;

  const handleOpenValidateDialog = React.useCallback((order: MerchantStoreOrderResponse) => {
    setDialogOrder(order);
    setIsDialogOpen(true);
  }, []);

  const handleOrderValidated = React.useCallback(
    (updated: MerchantStoreOrderResponse) => {
      setOrders((prev) => {
        const next = prev.map((item) =>
          item.orderReference === updated.orderReference ? updated : item
        );
        const pendingCount = next.filter((o) => o.pickupStatus === 'PENDING_PREPARATION').length;
        onPendingCountChange?.(pendingCount);
        return next;
      });
      showSuccessToast(
        `Commande ${updated.orderReference} validée ! Le client a été notifié par e-mail et dans l'application.`
      );
    },
    [onPendingCountChange, showSuccessToast]
  );

  const handleConfirmPickup = React.useCallback((order: MerchantStoreOrderResponse) => {
    setConfirmDialogOrder(order);
    setIsConfirmDialogOpen(true);
  }, []);

  const handleOrderPickedUp = React.useCallback(
    (updated: MerchantStoreOrderResponse) => {
      setOrders((prev) =>
        prev.map((item) => (item.orderReference === updated.orderReference ? updated : item))
      );
      showSuccessToast(`Retrait en boutique confirmé pour la commande ${updated.orderReference}.`);
    },
    [showSuccessToast]
  );

  const handleResetFilters = React.useCallback(() => {
    setSearchQuery('');
  }, []);

  return (
    <section aria-label="Commandes Click & Collect du commerce" className="space-y-5">
      <Card className="border-border bg-card shadow-xs">
        <CardHeader className="p-4 sm:p-5 pb-3 border-b border-border/50">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <CardTitle className="text-base sm:text-lg font-bold flex items-center gap-2">
                <ClipboardList className="size-5 text-primary shrink-0" />
                <span>Commandes Click &amp; Collect — {store.name}</span>
              </CardTitle>
              <CardDescription className="text-xs">
                Préparez les paniers à votre rythme, fixez une date limite de retrait et notifiez
                automatiquement vos clients.
              </CardDescription>
            </div>

            <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
              <Button
                type="button"
                size="sm"
                disabled={isRevoked || isLoading}
                onClick={() => setIsLookupDialogOpen(true)}
                className="gap-1.5 text-xs bg-blue-600 hover:bg-blue-700 text-white font-semibold cursor-pointer shadow-xs"
              >
                <QrCode className="size-3.5" />
                <span>Valider par code / QR</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isLoading}
                onClick={fetchStoreOrders}
                className="gap-1.5 text-xs cursor-pointer"
              >
                <RefreshCw className={`size-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                <span>Actualiser</span>
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-4 sm:p-5 pt-3.5 space-y-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Filtrer les commandes par état de retrait"
              className="flex items-center gap-1.5 p-1 bg-muted/60 rounded-xl border border-border/70 overflow-x-auto no-scrollbar"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeFilter === 'PENDING_PREPARATION'}
                onClick={() => setActiveFilter('PENDING_PREPARATION')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all shrink-0 cursor-pointer focus-visible:ring-2 focus-visible:ring-ring ${
                  activeFilter === 'PENDING_PREPARATION'
                    ? 'bg-background text-foreground font-semibold shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Clock className="size-3.5 text-amber-600 dark:text-amber-400" />
                <span>À préparer</span>
                <Badge
                  variant={counts.pending > 0 ? 'default' : 'secondary'}
                  className={`text-[10px] px-1.5 py-0 h-4 ${
                    counts.pending > 0 ? 'bg-amber-600 text-white' : ''
                  }`}
                >
                  {counts.pending}
                </Badge>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeFilter === 'READY_FOR_PICKUP'}
                onClick={() => setActiveFilter('READY_FOR_PICKUP')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all shrink-0 cursor-pointer focus-visible:ring-2 focus-visible:ring-ring ${
                  activeFilter === 'READY_FOR_PICKUP'
                    ? 'bg-background text-foreground font-semibold shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <CheckCircle2 className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Prêtes au retrait</span>
                <Badge variant="secondary" className="text-[10px] px-1.5 py-0 h-4">
                  {counts.ready}
                </Badge>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeFilter === 'PICKED_UP'}
                onClick={() => setActiveFilter('PICKED_UP')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all shrink-0 cursor-pointer focus-visible:ring-2 focus-visible:ring-ring ${
                  activeFilter === 'PICKED_UP'
                    ? 'bg-background text-foreground font-semibold shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <PackageCheck className="size-3.5 text-blue-600 dark:text-blue-400" />
                <span>Retirées</span>
                <Badge variant="secondary" className="text-[10px] px-1.5 py-0 h-4">
                  {counts.pickedUp}
                </Badge>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeFilter === 'ALL'}
                onClick={() => setActiveFilter('ALL')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all shrink-0 cursor-pointer focus-visible:ring-2 focus-visible:ring-ring ${
                  activeFilter === 'ALL'
                    ? 'bg-background text-foreground font-semibold shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <ClipboardList className="size-3.5 text-muted-foreground" />
                <span>Toutes</span>
                <Badge variant="secondary" className="text-[10px] px-1.5 py-0 h-4">
                  {orders.length}
                </Badge>
              </button>
            </div>

            <div className="relative w-full md:w-64">
              <Search className="size-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Réf., nom/email client, code, article..."
                aria-label="Rechercher une commande"
                className="pl-8 pr-8 h-8 text-xs"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  aria-label="Effacer la recherche"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {toastBanner && (
        <div
          role="status"
          aria-live="polite"
          className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-900 dark:text-emerald-200 text-xs flex items-center justify-between gap-2 animate-in fade-in duration-200"
        >
          <div className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>{toastBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastBanner(null)}
            aria-label="Fermer la notification"
            className="text-muted-foreground hover:text-foreground"
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}

      {!isLoading && error && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-destructive/10 border border-destructive/30 text-destructive flex items-start gap-3"
        >
          <AlertCircle className="size-5 mt-0.5 shrink-0" />
          <div className="flex-1 text-sm">
            <p className="font-semibold">Erreur de chargement des commandes</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{error}</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={fetchStoreOrders}
              className="mt-3 text-xs gap-1.5 cursor-pointer"
            >
              <RefreshCw className="size-3.5" />
              <span>Réessayer</span>
            </Button>
          </div>
        </div>
      )}

      {isLoading && (
        <div className="space-y-4">
          <MerchantOrderCardSkeleton />
          <MerchantOrderCardSkeleton />
        </div>
      )}

      {!isLoading && !error && filteredOrders.length === 0 && (
        <Empty className="border border-dashed border-border bg-card/50 rounded-xl py-10">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <ShoppingBag />
            </EmptyMedia>
            <EmptyTitle>
              {searchQuery.trim()
                ? 'Aucune commande ne correspond à votre recherche'
                : activeFilter === 'PENDING_PREPARATION'
                  ? 'Aucune commande à préparer pour le moment'
                  : activeFilter === 'READY_FOR_PICKUP'
                    ? 'Aucune commande en attente de retrait'
                    : 'Aucun retrait terminé dans cet onglet'}
            </EmptyTitle>
            <EmptyDescription>
              {searchQuery.trim()
                ? 'Essayez un autre code client ou une autre référence de commande.'
                : activeFilter === 'PENDING_PREPARATION'
                  ? 'Les nouvelles commandes Click & Collect réglées par vos clients apparaîtront automatiquement ici.'
                  : activeFilter === 'READY_FOR_PICKUP'
                    ? 'Dès que vous validez une commande et fixez sa date limite, elle s’affiche ici jusqu’au passage du client.'
                    : 'Les commandes remises en boutique apparaîtront dans cet historique.'}
            </EmptyDescription>
          </EmptyHeader>
          {searchQuery.trim() && (
            <EmptyContent>
              <Button type="button" variant="outline" size="sm" onClick={handleResetFilters}>
                Réinitialiser la recherche
              </Button>
            </EmptyContent>
          )}
        </Empty>
      )}

      {!isLoading && !error && filteredOrders.length > 0 && (
        <div ref={listTopRef} className="space-y-4 scroll-mt-4">
          {showPaginationBars && (
            <CatalogPaginationBar
              page={page}
              totalPages={totalPages}
              totalElements={filteredTotalElements}
              rowsPerPage={rowsPerPage}
              columns={SINGLE_COLUMN_GRID}
              rowsOptions={ORDERS_PER_PAGE_OPTIONS}
              selectorLabel="Commandes / page :"
              optionUnitLabel="commandes"
              itemLabel="commandes"
              onPageChange={setPage}
              onRowsPerPageChange={setRowsPerPage}
            />
          )}

          {paginatedOrders.map((order) => (
            <MerchantOrderCard
              key={`${order.orderReference}-${order.storeUid}`}
              order={order}
              isRevoked={isRevoked}
              isConfirmingPickup={
                isConfirmDialogOpen && confirmDialogOrder?.orderReference === order.orderReference
              }
              onOpenValidateDialog={handleOpenValidateDialog}
              onConfirmPickup={handleConfirmPickup}
            />
          ))}

          {showPaginationBars && (
            <CatalogPaginationBar
              page={page}
              totalPages={totalPages}
              totalElements={filteredTotalElements}
              rowsPerPage={rowsPerPage}
              columns={SINGLE_COLUMN_GRID}
              rowsOptions={ORDERS_PER_PAGE_OPTIONS}
              selectorLabel="Commandes / page :"
              optionUnitLabel="commandes"
              itemLabel="commandes"
              onPageChange={handleBottomPageChange}
              onRowsPerPageChange={setRowsPerPage}
            />
          )}
        </div>
      )}

      <ValidateOrderPickupDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        order={dialogOrder}
        store={store}
        onValidated={handleOrderValidated}
      />

      <ConfirmOrderPickupDialog
        open={isConfirmDialogOpen}
        onOpenChange={setIsConfirmDialogOpen}
        order={confirmDialogOrder}
        store={store}
        onConfirmed={handleOrderPickedUp}
      />

      <LookupOrderPickupDialog
        open={isLookupDialogOpen}
        onOpenChange={setIsLookupDialogOpen}
        store={store}
        onConfirmed={handleOrderPickedUp}
      />
    </section>
  );
}
