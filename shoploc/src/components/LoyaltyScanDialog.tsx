import * as React from 'react';
import { ROUTES } from '@/config/routes';
import { useMerchantStores } from '@/hooks/useMerchantStores';
import { identifyCustomerByCardNumber } from '@/lib/api';
import { clientCodeSchema } from '@/lib/validation/clientCode';
import { ManualClientCodeForm } from '@/components/ManualClientCodeForm';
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
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { AlertCircle, Keyboard, QrCode } from 'lucide-react';

export interface LoyaltyScanDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Scan-only modal for merchant loyalty card identification.
 * Once the customer QR/code is scanned and verified, redirects to `/stores/[id]/scan?code=...`
 * so the full cashier workflow (customer card, checkout, gift redemption) runs on its dedicated page.
 */
export function LoyaltyScanDialog({ open, onOpenChange }: LoyaltyScanDialogProps) {
  const {
    stores: myStores,
    selectedStoreUid,
    setSelectedStoreUid,
    selectedStore,
    isLoading: isLoadingStores,
    error: storesError,
  } = useMerchantStores(open);

  const [mode, setMode] = React.useState<'camera' | 'manual'>('camera');
  const [isIdentifying, setIsIdentifying] = React.useState(false);
  const [scanError, setScanError] = React.useState<string | null>(null);
  const isBusyRef = React.useRef(false);

  React.useEffect(() => {
    if (!open) return;
    setMode('camera');
    setIsIdentifying(false);
    setScanError(null);
    isBusyRef.current = false;
  }, [open]);

  const handleIdentifyAndRedirect = React.useCallback(
    async (rawCode: string) => {
      if (!selectedStore || isBusyRef.current) return;

      const parsed = clientCodeSchema.safeParse(rawCode);
      if (!parsed.success) {
        setScanError(parsed.error.issues[0]?.message ?? 'Code client invalide.');
        return;
      }

      isBusyRef.current = true;
      setIsIdentifying(true);
      setScanError(null);

      try {
        await identifyCustomerByCardNumber(parsed.data);
        onOpenChange(false);
        window.location.assign(ROUTES.storeScan(selectedStore.uid, parsed.data));
      } catch (err: unknown) {
        isBusyRef.current = false;
        setScanError(
          err instanceof Error
            ? err.message
            : "Erreur inattendue lors de l'identification du client."
        );
      } finally {
        setIsIdentifying(false);
      }
    },
    [selectedStore, onOpenChange]
  );

  const displayError = scanError ?? storesError;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <QrCode className="size-5 text-primary" />
            <span>Scanner une carte fidélité</span>
          </DialogTitle>
          <DialogDescription>
            Scannez le QR code fidélité du client ou saisissez son code à 7 caractères pour ouvrir
            son dossier en caisse.
          </DialogDescription>
        </DialogHeader>

        {isLoadingStores && (
          <div className="space-y-3 py-2">
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-48 w-full" />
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

        {!isLoadingStores && !storesError && myStores.length === 0 && (
          <div className="p-3 rounded-lg bg-muted/40 text-muted-foreground text-xs">
            Aucun commerce associé à votre compte.
          </div>
        )}

        {!isLoadingStores && !storesError && myStores.length > 1 && (
          <div className="space-y-1.5">
            <Label htmlFor="loyalty-modal-store-select">Commerce concerné</Label>
            <select
              id="loyalty-modal-store-select"
              value={selectedStoreUid}
              onChange={(e) => {
                setSelectedStoreUid(e.target.value);
                setScanError(null);
              }}
              disabled={isIdentifying}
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

        {!isLoadingStores && !storesError && selectedStore && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 border-b border-border pb-3">
              <Button
                type="button"
                variant={mode === 'camera' ? 'default' : 'outline'}
                size="sm"
                onClick={() => {
                  setMode('camera');
                  setScanError(null);
                }}
                disabled={isIdentifying}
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
                  setScanError(null);
                }}
                disabled={isIdentifying}
                className="flex-1 gap-1.5 cursor-pointer"
              >
                <Keyboard className="size-4" />
                <span>Saisie manuelle</span>
              </Button>
            </div>

            {mode === 'camera' ? (
              <div className="space-y-3">
                <React.Suspense fallback={<Skeleton className="h-48 w-full" />}>
                  <ClientCameraScanner
                    onScanSuccess={(decoded) => void handleIdentifyAndRedirect(decoded)}
                    isProcessing={isIdentifying}
                    className="w-full"
                  />
                </React.Suspense>
                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => onOpenChange(false)}
                    disabled={isIdentifying}
                  >
                    Fermer
                  </Button>
                </DialogFooter>
              </div>
            ) : (
              <div className="space-y-3">
                <ManualClientCodeForm
                  onSubmitCode={(code) => void handleIdentifyAndRedirect(code)}
                  isLoading={isIdentifying}
                  className="w-full mx-auto"
                />
                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => onOpenChange(false)}
                    disabled={isIdentifying}
                  >
                    Annuler
                  </Button>
                </DialogFooter>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
