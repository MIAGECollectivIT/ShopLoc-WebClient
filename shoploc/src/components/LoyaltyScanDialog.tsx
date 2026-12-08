import * as React from 'react';
import type { StoreResponse } from '@/types/store';
import { getMyStores } from '@/lib/api';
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
  const [myStores, setMyStores] = React.useState<StoreResponse[]>([]);
  const [selectedStoreUid, setSelectedStoreUid] = React.useState<string>('');
  const [isLoadingStores, setIsLoadingStores] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    let active = true;
    setIsLoadingStores(true);
    setError(null);

    getMyStores()
      .then((list) => {
        if (!active) return;
        setMyStores(list);
        if (list.length > 0) {
          setSelectedStoreUid((prev) =>
            prev && list.some((s) => s.uid === prev) ? prev : list[0].uid
          );
        }
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Impossible de charger vos commerces.');
      })
      .finally(() => {
        if (active) setIsLoadingStores(false);
      });

    return () => {
      active = false;
    };
  }, [open]);

  const selectedStore = React.useMemo(
    () => myStores.find((s) => s.uid === selectedStoreUid) ?? null,
    [myStores, selectedStoreUid]
  );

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
