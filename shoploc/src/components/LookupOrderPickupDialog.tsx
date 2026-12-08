import * as React from 'react';
import type { MerchantStoreOrderResponse } from '@/types/order';
import type { Store, StoreResponse } from '@/types/store';
import { formatMoney } from '@/lib/format';
import { confirmPickupCodeSchema } from '@/lib/validation/orderPickup';
import { getMyStores, lookupMerchantOrderByPickupCode, markMerchantOrderPickedUp } from '@/lib/api';
const ClientCameraScanner = React.lazy(() =>
  import('@/components/ClientCameraScanner').then((m) => ({
    default: m.ClientCameraScanner,
  }))
);
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Keyboard,
  Loader2,
  PackageCheck,
  QrCode,
  Search,
  ShoppingBag,
} from 'lucide-react';

export interface LookupOrderPickupDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  store?: Store | null;
  onConfirmed?: (updatedOrder: MerchantStoreOrderResponse) => void;
}

/**
 * Industry-standard Click & Collect counter modal:
 * 1) Scan QR or enter pickup code -> lookup order
 * 2) Review order items & details
 * 3) Confirm in-store pickup (SLE-52 / SLE-352)
 *
 * Reusable both from a store's orders dashboard (with `store` prop) and globally
 * from the merchant sidebar (auto-loading `getMyStores()`).
 */
export function LookupOrderPickupDialog({
  open,
  onOpenChange,
  store,
  onConfirmed,
}: LookupOrderPickupDialogProps) {
  const [myStores, setMyStores] = React.useState<StoreResponse[]>([]);
  const [selectedStoreUid, setSelectedStoreUid] = React.useState<string>('');
  const [isLoadingStores, setIsLoadingStores] = React.useState(false);

  const [mode, setMode] = React.useState<'manual' | 'qr'>('qr');
  const [pickupCode, setPickupCode] = React.useState('');
  const [fieldError, setFieldError] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [successMessage, setSuccessMessage] = React.useState<string | null>(null);
  const [isLookingUp, setIsLookingUp] = React.useState(false);
  const [isConfirming, setIsConfirming] = React.useState(false);
  const [matchedOrder, setMatchedOrder] = React.useState<MerchantStoreOrderResponse | null>(null);
  const [verifiedCode, setVerifiedCode] = React.useState<string>('');

  const activeStoreUid = store?.uid ?? selectedStoreUid;

  React.useEffect(() => {
    if (!open) return;
    setMode('qr');
    setPickupCode('');
    setFieldError(null);
    setError(null);
    setSuccessMessage(null);
    setIsLookingUp(false);
    setIsConfirming(false);
    setMatchedOrder(null);
    setVerifiedCode('');

    if (!store) {
      let active = true;
      setIsLoadingStores(true);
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
    }
  }, [open, store]);

  const handleLookup = React.useCallback(
    async (rawCode: string) => {
      if (!activeStoreUid || isLookingUp || isConfirming) return;
      setFieldError(null);
      setError(null);
      setSuccessMessage(null);

      const parsed = confirmPickupCodeSchema.safeParse({ pickupCode: rawCode });
      if (!parsed.success) {
        setFieldError(parsed.error.issues[0]?.message ?? 'Code de retrait invalide');
        return;
      }

      try {
        setIsLookingUp(true);
        const found = await lookupMerchantOrderByPickupCode(activeStoreUid, parsed.data.pickupCode);
        setMatchedOrder(found);
        setVerifiedCode(parsed.data.pickupCode);
      } catch (err: unknown) {
        setError(
          err instanceof Error ? err.message : 'Aucune commande prête trouvée pour ce code.'
        );
      } finally {
        setIsLookingUp(false);
      }
    },
    [activeStoreUid, isLookingUp, isConfirming]
  );

  const handleConfirm = React.useCallback(async () => {
    if (!activeStoreUid || !matchedOrder || !verifiedCode || isConfirming) return;
    try {
      setIsConfirming(true);
      setError(null);
      const updated = await markMerchantOrderPickedUp(
        activeStoreUid,
        matchedOrder.orderReference,
        verifiedCode
      );
      if (onConfirmed) {
        onConfirmed(updated);
        onOpenChange(false);
      } else {
        setSuccessMessage(`Retrait confirmé pour la commande ${updated.orderReference}.`);
        setMatchedOrder(null);
        setVerifiedCode('');
        setPickupCode('');
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Impossible de confirmer le retrait de la commande.'
      );
    } finally {
      setIsConfirming(false);
    }
  }, [activeStoreUid, matchedOrder, verifiedCode, isConfirming, onConfirmed, onOpenChange]);

  const handleResetLookup = React.useCallback(() => {
    setMatchedOrder(null);
    setVerifiedCode('');
    setPickupCode('');
    setFieldError(null);
    setError(null);
  }, []);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <QrCode className="size-5 text-primary" />
            <span>
              {matchedOrder
                ? `Commande ${matchedOrder.orderReference}`
                : 'Valider un retrait par code ou QR'}
            </span>
          </DialogTitle>
          <DialogDescription>
            {matchedOrder
              ? 'Vérifiez les articles à remettre au client puis confirmez le retrait.'
              : 'Saisissez le code de retrait ou scannez le QR code du client pour retrouver sa commande.'}
          </DialogDescription>
        </DialogHeader>

        {!store && isLoadingStores && (
          <div className="space-y-3 py-2">
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
        )}

        {!store && !isLoadingStores && myStores.length > 1 && !matchedOrder && (
          <div className="space-y-1.5">
            <Label htmlFor="modal-pickup-store-select">Commerce concerné</Label>
            <select
              id="modal-pickup-store-select"
              value={selectedStoreUid}
              onChange={(e) => {
                setSelectedStoreUid(e.target.value);
                handleResetLookup();
              }}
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

        {!store && !isLoadingStores && myStores.length === 0 && !error && (
          <div className="p-3 rounded-lg bg-muted/40 text-muted-foreground text-xs">
            Aucun commerce associé à votre compte.
          </div>
        )}

        {successMessage && (
          <div
            role="status"
            className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 dark:text-emerald-200 text-xs flex items-center gap-2"
          >
            <CheckCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>{successMessage}</span>
          </div>
        )}

        {error && (
          <div className="p-2.5 rounded-lg bg-destructive/10 text-destructive text-xs flex items-center gap-2">
            <AlertCircle className="size-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {(store || (!isLoadingStores && myStores.length > 0)) &&
          (!matchedOrder ? (
            <>
              <div className="flex items-center gap-2 border-b border-border pb-3">
                <Button
                  type="button"
                  variant={mode === 'qr' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setMode('qr')}
                  disabled={isLookingUp}
                  className="flex-1 gap-1.5 cursor-pointer"
                >
                  <QrCode className="size-4" />
                  <span>Scanner QR code</span>
                </Button>
                <Button
                  type="button"
                  variant={mode === 'manual' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setMode('manual')}
                  disabled={isLookingUp}
                  className="flex-1 gap-1.5 cursor-pointer"
                >
                  <Keyboard className="size-4" />
                  <span>Saisie manuelle</span>
                </Button>
              </div>

              {mode === 'manual' ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleLookup(pickupCode);
                  }}
                  className="space-y-4"
                >
                  <div className="space-y-2">
                    <Label htmlFor="lookup-pickup-code">Code de retrait</Label>
                    <Input
                      id="lookup-pickup-code"
                      type="text"
                      value={pickupCode}
                      onChange={(e) => {
                        setPickupCode(e.target.value.toUpperCase());
                        if (fieldError) setFieldError(null);
                      }}
                      placeholder="Ex : AB12CD"
                      maxLength={16}
                      autoFocus
                      disabled={isLookingUp}
                      className="font-mono uppercase tracking-widest"
                    />
                    {fieldError && <p className="text-destructive text-xs">{fieldError}</p>}
                  </div>

                  <DialogFooter>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => onOpenChange(false)}
                      disabled={isLookingUp}
                    >
                      Annuler
                    </Button>
                    <Button type="submit" disabled={isLookingUp} className="gap-1.5">
                      {isLookingUp ? (
                        <>
                          <Loader2 className="size-4 animate-spin" />
                          <span>Recherche...</span>
                        </>
                      ) : (
                        <>
                          <Search className="size-4" />
                          <span>Rechercher la commande</span>
                        </>
                      )}
                    </Button>
                  </DialogFooter>
                </form>
              ) : (
                <div className="space-y-3">
                  <React.Suspense fallback={<Skeleton className="h-48 w-full" />}>
                    <ClientCameraScanner
                      onScanSuccess={(decoded) => void handleLookup(decoded)}
                      isProcessing={isLookingUp}
                    />
                  </React.Suspense>
                  <DialogFooter>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => onOpenChange(false)}
                      disabled={isLookingUp}
                    >
                      Fermer
                    </Button>
                  </DialogFooter>
                </div>
              )}
            </>
          ) : (
            <div className="space-y-4">
              <div className="p-3 rounded-lg border border-border bg-muted/30 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-sm text-foreground">
                      {matchedOrder.orderReference}
                    </span>
                    {matchedOrder.clientCode && (
                      <Badge variant="outline" className="font-mono text-[11px]">
                        Client : {matchedOrder.clientCode}
                      </Badge>
                    )}
                  </div>
                  <Badge variant="secondary" className="font-mono font-bold tracking-wider">
                    Code : {verifiedCode}
                  </Badge>
                </div>

                <div className="divide-y divide-border/50 border-t border-border/50 pt-2">
                  {matchedOrder.items.map((item) => (
                    <div key={item.uid} className="py-1.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <ShoppingBag className="size-3.5 text-muted-foreground shrink-0" />
                        <span className="font-medium truncate">{item.productName}</span>
                        <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 shrink-0">
                          x{item.quantity}
                        </Badge>
                      </div>
                      <span className="font-mono font-semibold shrink-0">
                        {formatMoney(item.totalPrice)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-border/50 font-semibold text-sm">
                  <span>Total commerce</span>
                  <span className="font-mono text-emerald-600 dark:text-emerald-400">
                    {formatMoney(matchedOrder.storeSubtotal)}
                  </span>
                </div>
              </div>

              <DialogFooter className="gap-2 sm:gap-0">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleResetLookup}
                  disabled={isConfirming}
                  className="gap-1.5"
                >
                  <ArrowLeft className="size-4" />
                  <span>Autre code</span>
                </Button>
                <Button
                  type="button"
                  onClick={() => void handleConfirm()}
                  disabled={isConfirming}
                  className="gap-1.5 bg-blue-600 hover:bg-blue-700 text-white"
                >
                  {isConfirming ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      <span>Validation...</span>
                    </>
                  ) : (
                    <>
                      <PackageCheck className="size-4" />
                      <span>Confirmer le retrait</span>
                    </>
                  )}
                </Button>
              </DialogFooter>
            </div>
          ))}
      </DialogContent>
    </Dialog>
  );
}
