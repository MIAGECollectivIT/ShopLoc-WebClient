import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
} from '@/components/ui/empty';
import { useAuth } from '@/lib/auth';
import { getPublicGiftsPage } from '@/lib/api';
import { useCustomerLoyaltyStatus } from '@/hooks/useCustomerLoyaltyStatus';
import { usePaginatedList } from '@/hooks/usePaginatedList';
import type { LoyaltyGift } from '@/types/gift';
import { InteractiveGiftCard, InteractiveGiftCardSkeleton } from './InteractiveGiftCard';
import { CatalogPaginationBar } from './CatalogPaginationBar';
import { VfpPrivilegesBanner } from './VfpPrivilegesBanner';
import { VfpBenefitsDialog } from './VfpBenefitsDialog';
import { Gift, Coins, RefreshCw, AlertCircle, Crown } from 'lucide-react';

export interface StoreClientGiftsCatalogProps {
  storeUid: string;
  storeName?: string;
  catalogMode?: 'standard' | 'vfp';
}

export function StoreClientGiftsCatalog({
  storeUid,
  storeName,
  catalogMode = 'standard',
}: StoreClientGiftsCatalogProps) {
  const { user, token, isAuthenticated } = useAuth();
  const isVfpTab = catalogMode === 'vfp';
  const listTopRef = React.useRef<HTMLDivElement | null>(null);

  // User loyalty points & VFP status
  const { userPoints, availablePoints, isLoadingPoints, vfpStatus, isVfp, eligibleStoreUids } =
    useCustomerLoyaltyStatus(isAuthenticated, user?.id, token);
  const [isVfpDialogOpen, setIsVfpDialogOpen] = React.useState(false);

  const filterKey = React.useMemo(() => `${storeUid}:${catalogMode}`, [storeUid, catalogMode]);

  const fetchGiftsPage = React.useCallback(
    (targetPage: number, targetSize: number) =>
      getPublicGiftsPage({
        storeUid,
        vfpExclusive: isVfpTab,
        page: targetPage,
        size: targetSize,
      }),
    [storeUid, isVfpTab]
  );

  const {
    items: displayedGifts,
    page,
    rowsPerPage,
    pageSize,
    totalElements,
    totalPages,
    isLoading,
    error,
    setPage,
    setRowsPerPage,
    retry: loadGifts,
  } = usePaginatedList<LoyaltyGift>({
    fetchPage: fetchGiftsPage,
    filterKey,
  });

  const handleBottomPageChange = React.useCallback(
    (nextPage: number) => {
      setPage(nextPage);
      listTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    [setPage]
  );

  const giftItemLabel = isVfpTab ? 'cadeaux VFP' : 'cadeaux';
  const showPaginationBars = !error && (totalElements > 0 || isLoading);

  return (
    <div className="space-y-6">
      {/* Header toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
              {isVfpTab ? (
                <Crown className="size-5 text-amber-600 dark:text-amber-400" />
              ) : (
                <Gift className="size-5 text-primary" />
              )}
              <span>{isVfpTab ? 'Privilèges VFP' : 'Cadeaux'}</span>
            </h2>
            <Badge variant="secondary" className="font-mono text-xs">
              {totalElements} {totalElements > 1 ? 'lots' : 'lot'}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            {isVfpTab
              ? `Sélection exclusive réservée aux membres VFP chez ${storeName || 'ce commerce'}.`
              : `Échangez vos points contre ces récompenses offertes par ${storeName || 'ce commerce'}.`}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* User balance pill if authenticated */}
          {isAuthenticated && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-xs text-amber-700 dark:text-amber-400 font-medium">
              <Coins className="size-3.5 text-amber-500" />
              <span>Votre solde :</span>
              <strong>{isLoadingPoints ? '...' : `${userPoints ?? 0} pts`}</strong>
            </div>
          )}
        </div>
      </div>

      {/* Contextual VFP banner when viewing VFP-exclusive gifts */}
      {isVfpTab && (
        <VfpPrivilegesBanner
          isVfp={isVfp}
          isAuthenticated={isAuthenticated}
          currentTransactionCount={vfpStatus?.currentTransactionCount}
          onOpenVfpDialog={() => setIsVfpDialogOpen(true)}
        />
      )}

      <div ref={listTopRef} className="space-y-6 scroll-mt-4">
        {showPaginationBars && (
          <CatalogPaginationBar
            page={page}
            totalPages={totalPages}
            totalElements={totalElements}
            rowsPerPage={rowsPerPage}
            isLoading={isLoading}
            itemLabel={giftItemLabel}
            onPageChange={setPage}
            onRowsPerPageChange={setRowsPerPage}
          />
        )}

        {/* Gifts Grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {Array.from({ length: Math.min(pageSize, 15) }).map((_, i) => (
              <InteractiveGiftCardSkeleton key={i} />
            ))}
          </div>
        ) : error ? (
          <div className="p-8 text-center bg-card border border-destructive/20 rounded-xl space-y-3">
            <AlertCircle className="size-8 text-destructive mx-auto" />
            <p className="text-sm font-medium text-destructive">{error}</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={loadGifts}
              className="gap-1.5 text-xs"
            >
              <RefreshCw className="size-3.5" />
              <span>Réessayer</span>
            </Button>
          </div>
        ) : displayedGifts.length === 0 ? (
          <Empty className="border border-border rounded-xl bg-card p-12">
            <EmptyHeader>
              <EmptyMedia>
                {isVfpTab ? (
                  <Crown className="size-10 text-amber-500 stroke-1" />
                ) : (
                  <Gift className="size-10 text-muted-foreground stroke-1" />
                )}
              </EmptyMedia>
              <EmptyTitle>
                {isVfpTab
                  ? 'Aucun cadeau exclusif VFP pour le moment'
                  : 'Aucun cadeau pour le moment'}
              </EmptyTitle>
              <EmptyDescription>
                {isVfpTab
                  ? `${storeName || 'Ce commerce'} n'a pas encore publié de récompenses réservées aux membres VFP.`
                  : `${storeName || 'Ce commerce'} n'a pas encore configuré de catalogue de récompenses fidélité.`}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {displayedGifts.map((gift) => (
              <InteractiveGiftCard
                key={gift.uid}
                gift={gift}
                userPoints={availablePoints}
                isAuthenticated={isAuthenticated}
                isLoadingUserPoints={isLoadingPoints}
                isVfp={isVfp}
                hasPriorPurchase={eligibleStoreUids.includes(gift.storeUid)}
              />
            ))}
          </div>
        )}

        {showPaginationBars && (
          <CatalogPaginationBar
            page={page}
            totalPages={totalPages}
            totalElements={totalElements}
            rowsPerPage={rowsPerPage}
            isLoading={isLoading}
            itemLabel={giftItemLabel}
            onPageChange={handleBottomPageChange}
            onRowsPerPageChange={setRowsPerPage}
          />
        )}
      </div>

      <VfpBenefitsDialog
        isOpen={isVfpDialogOpen}
        onClose={() => setIsVfpDialogOpen(false)}
        isVfp={isVfp}
        currentTransactionCount={vfpStatus?.currentTransactionCount}
      />
    </div>
  );
}
