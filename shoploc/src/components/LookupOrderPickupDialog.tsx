import * as React from 'react';
import type { Store } from '@/types/store';
import { ROUTES } from '@/config/routes';
import { useMerchantStores } from '@/hooks/useMerchantStores';
import { confirmPickupCodeSchema } from '@/lib/validation/orderPickup';
import { lookupMerchantOrderByPickupCode } from '@/lib/api';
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
import { Skeleton } from '@/components/ui/skeleton';
import { AlertCircle, Keyboard, Loader2, QrCode, Search } from 'lucide-react';

export interface LookupOrderPickupDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  store?: Store | null;
}

/**
 * Scan-only Click & Collect modal (SLE-52 / SLE-352):
 * 1) Scan QR or enter pickup code -> verify order exists
 * 2) Close modal and redirect to `/stores/[id]/pickup?code=...` so order review
 *    and pickup confirmation take place on the dedicated page.
 */
export function LookupOrderPickupDialog({
  open,
  onOpenChange,
  store,
}: LookupOrderPickupDialogProps) {
  const {
    stores: myStores,
    selectedStoreUid,
    setSelectedStoreUid,
    isLoading: isLoadingStores,
    error: storesError,
  } = useMerchantStores(open && !store);

  const [mode, setMode] = React.useState<'manual' | 'qr'>('qr');
  const [pickupCode, setPickupCode] = React.useState('');
  const [fieldError, setFieldError] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [isLookingUp, setIsLookingUp] = React.useState(false);
  const isBusyRef = React.useRef(false);

  const activeStoreUid = store?.uid ?? selectedStoreUid;
  const displayError = error ?? storesError;

  React.useEffect(() => {
    if (!open) return;
    setMode('qr');
    setPickupCode('');
    setFieldError(null);
    setError(null);
    setIsLookingUp(false);
    isBusyRef.current = false;
  }, [open]);

  const handleLookup = React.useCallback(
    async (rawCode: string) => {
      if (!activeStoreUid || isBusyRef.current) return;
      setFieldError(null);
      setError(null);

      const parsed = confirmPickupCodeSchema.safeParse({ pickupCode: rawCode });
      if (!parsed.success) {
        setFieldError(parsed.error.issues[0]?.message ?? 'Code de retrait invalide');
        return;
      }

      try {
        isBusyRef.current = true;
        setIsLookingUp(true);
        await lookupMerchantOrderByPickupCode(activeStoreUid, parsed.data.pickupCode);
        onOpenChange(false);
        window.location.assign(ROUTES.storePickup(activeStoreUid, parsed.data.pickupCode));
      } catch (err: unknown) {
        isBusyRef.current = false;
        setError(
          err instanceof Error ? err.message : 'Aucune commande prête trouvée pour ce code.'
        );
      } finally {
        setIsLookingUp(false);
      }
    },
    [activeStoreUid, onOpenChange]
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <QrCode className="size-5 text-primary" />
            <span>Scanner un retrait Click &amp; Collect</span>
          </DialogTitle>
          <DialogDescription>
            Scannez le QR code du client ou saisissez son code de retrait pour ouvrir la fiche de
            remise du colis.
          </DialogDescription>
        </DialogHeader>

        {!store && isLoadingStores && (
          <div className="space-y-3 py-2">
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
        )}

        {!store && !isLoadingStores && myStores.length > 1 && (
          <div className="space-y-1.5">
            <Label htmlFor="modal-pickup-store-select">Commerce concerné</Label>
            <select
              id="modal-pickup-store-select"
              value={selectedStoreUid}
              onChange={(e) => {
                setSelectedStoreUid(e.target.value);
                setPickupCode('');
                setFieldError(null);
                setError(null);
              }}
              disabled={isLookingUp}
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

        {!store && !isLoadingStores && myStores.length === 0 && !displayError && (
          <div className="p-3 rounded-lg bg-muted/40 text-muted-foreground text-xs">
            Aucun commerce associé à votre compte.
          </div>
        )}

        {displayError && (
          <div
            className="p-2.5 rounded-lg bg-destructive/10 text-destructive text-xs flex items-center gap-2"
            role="alert"
          >
            <AlertCircle className="size-4 shrink-0" />
            <span>{displayError}</span>
          </div>
        )}

        {(store || (!isLoadingStores && myStores.length > 0)) && (
          <>
            <div className="flex items-center gap-2 border-b border-border pb-3">
              <Button
                type="button"
                variant={mode === 'qr' ? 'default' : 'outline'}
                size="sm"
                onClick={() => {
                  setMode('qr');
                  setError(null);
                  setFieldError(null);
                }}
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
                onClick={() => {
                  setMode('manual');
                  setError(null);
                  setFieldError(null);
                }}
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
        )}
      </DialogContent>
    </Dialog>
  );
}
