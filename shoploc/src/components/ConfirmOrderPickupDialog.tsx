import * as React from 'react';
import type { MerchantStoreOrderResponse } from '@/types/order';
import type { Store } from '@/types/store';
import { confirmPickupCodeSchema } from '@/lib/validation/orderPickup';
import { markMerchantOrderPickedUp } from '@/lib/api';
import { ClientCameraScanner } from '@/components/ClientCameraScanner';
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
import { AlertCircle, Keyboard, Loader2, PackageCheck, QrCode } from 'lucide-react';

export interface ConfirmOrderPickupDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  order: MerchantStoreOrderResponse | null;
  store: Store;
  onConfirmed: (updatedOrder: MerchantStoreOrderResponse) => void;
}

/**
 * Dialog allowing a merchant to validate Click & Collect customer pickup either by entering
 * the 6-character code manually or by scanning the customer's QR code (SLE-52 / SLE-352).
 */
export function ConfirmOrderPickupDialog({
  open,
  onOpenChange,
  order,
  store,
  onConfirmed,
}: ConfirmOrderPickupDialogProps) {
  const [mode, setMode] = React.useState<'manual' | 'qr'>('qr');
  const [pickupCode, setPickupCode] = React.useState('');
  const [fieldError, setFieldError] = React.useState<string | null>(null);
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (open) {
      setMode('qr');
      setPickupCode('');
      setFieldError(null);
      setSubmitError(null);
      setIsSubmitting(false);
    }
  }, [open, order?.orderReference]);

  const submitPickupCode = React.useCallback(
    async (rawCode: string) => {
      if (!order || isSubmitting) return;
      setFieldError(null);
      setSubmitError(null);

      const parsed = confirmPickupCodeSchema.safeParse({ pickupCode: rawCode });
      if (!parsed.success) {
        setFieldError(parsed.error.issues[0]?.message ?? 'Code de retrait invalide');
        return;
      }

      try {
        setIsSubmitting(true);
        const updated = await markMerchantOrderPickedUp(
          store.uid,
          order.orderReference,
          parsed.data.pickupCode
        );
        onConfirmed(updated);
        onOpenChange(false);
      } catch (err: unknown) {
        setSubmitError(
          err instanceof Error ? err.message : 'Impossible de confirmer le retrait en boutique.'
        );
      } finally {
        setIsSubmitting(false);
      }
    },
    [order, isSubmitting, store.uid, onConfirmed, onOpenChange]
  );

  const handleFormSubmit = React.useCallback(
    (e: React.SyntheticEvent<HTMLFormElement>) => {
      e.preventDefault();
      void submitPickupCode(pickupCode);
    },
    [pickupCode, submitPickupCode]
  );

  const handleQrScanSuccess = React.useCallback(
    (decodedCode: string) => {
      const normalized = decodedCode.trim().toUpperCase();
      setPickupCode(normalized);
      void submitPickupCode(normalized);
    },
    [submitPickupCode]
  );

  if (!order) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <PackageCheck className="size-5 text-primary" />
            <span>Valider le retrait — {order.orderReference}</span>
          </DialogTitle>
          <DialogDescription>
            Saisissez le code de retrait présenté par le client ou scannez son QR code.
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-2 border-b border-border pb-3">
          <Button
            type="button"
            variant={mode === 'qr' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setMode('qr')}
            disabled={isSubmitting}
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
            disabled={isSubmitting}
            className="flex-1 gap-1.5 cursor-pointer"
          >
            <Keyboard className="size-4" />
            <span>Saisie manuelle</span>
          </Button>
        </div>

        {submitError && (
          <div className="p-2.5 rounded-lg bg-destructive/10 text-destructive text-xs flex items-center gap-2">
            <AlertCircle className="size-4 shrink-0" />
            <span>{submitError}</span>
          </div>
        )}

        {mode === 'manual' ? (
          <form onSubmit={handleFormSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="pickup-code-input">Code de retrait</Label>
              <Input
                id="pickup-code-input"
                type="text"
                value={pickupCode}
                onChange={(e) => {
                  setPickupCode(e.target.value.toUpperCase());
                  if (fieldError) setFieldError(null);
                }}
                placeholder="Ex : AB12CD"
                maxLength={16}
                autoFocus
                disabled={isSubmitting}
                className="font-mono uppercase tracking-widest"
              />
              {fieldError && <p className="text-destructive text-xs">{fieldError}</p>}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isSubmitting}
              >
                Annuler
              </Button>
              <Button type="submit" disabled={isSubmitting} className="gap-1.5">
                {isSubmitting ? (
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
          </form>
        ) : (
          <div className="space-y-3">
            <ClientCameraScanner onScanSuccess={handleQrScanSuccess} isProcessing={isSubmitting} />
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isSubmitting}
              >
                Fermer
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
