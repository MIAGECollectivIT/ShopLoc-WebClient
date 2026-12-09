import * as React from 'react';
import type { Store } from '@/types/store';
import { useMerchantStores } from '@/hooks/useMerchantStores';
import { MerchantLoyaltyScanner } from '@/components/MerchantLoyaltyScanner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { AlertCircle, QrCode } from 'lucide-react';

export interface LoyaltyScanDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Global merchant modal wrapping `MerchantLoyaltyScanner` so merchants can scan a
 * customer's loyalty card (QR or manual code) directly from the sidebar.
 */
export function LoyaltyScanDialog({ open, onOpenChange }: LoyaltyScanDialogProps) {
  const {
    stores: myStores,
    selectedStoreUid,
    setSelectedStoreUid,
    selectedStore,
    isLoading: isLoadingStores,
    error,
  } = useMerchantStores(open);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <QrCode className="size-5 text-primary" />
            <span>Scanner une carte fidélité</span>
          </DialogTitle>
          <DialogDescription>
            Saisissez le code client ou scannez le QR code fidélité du client pour créditer des
            points ou valider un cadeau.
          </DialogDescription>
        </DialogHeader>

        {isLoadingStores && (
          <div className="space-y-3 py-2">
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-48 w-full" />
          </div>
        )}

        {error && (
          <div className="p-2.5 rounded-lg bg-destructive/10 text-destructive text-xs flex items-center gap-2">
            <AlertCircle className="size-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {!isLoadingStores && !error && myStores.length === 0 && (
          <div className="p-3 rounded-lg bg-muted/40 text-muted-foreground text-xs">
            Aucun commerce associé à votre compte.
          </div>
        )}

        {!isLoadingStores && !error && myStores.length > 1 && (
          <div className="space-y-1.5">
            <Label htmlFor="loyalty-modal-store-select">Commerce concerné</Label>
            <select
              id="loyalty-modal-store-select"
              value={selectedStoreUid}
              onChange={(e) => setSelectedStoreUid(e.target.value)}
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {myStores.map((s) => (
                <option key={s.uid} value={s.uid}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {!isLoadingStores && !error && selectedStore && (
          <MerchantLoyaltyScanner
            key={selectedStore.uid}
            storeUid={selectedStore.uid}
            storeName={selectedStore.name}
            embedded={true}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
