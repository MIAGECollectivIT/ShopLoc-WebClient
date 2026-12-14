import * as React from 'react';
import type { MerchantStoreOrderResponse } from '@/types/order';
import { ROUTES } from '@/config/routes';
import { formatMoney } from '@/lib/format';
import { confirmPickupCodeSchema } from '@/lib/validation/orderPickup';
import { lookupMerchantOrderByPickupCode, markMerchantOrderPickedUp } from '@/lib/api';
import { toast } from '@/lib/toast';
const ClientCameraScanner = React.lazy(() =>
  import('@/components/ClientCameraScanner').then((m) => ({
    default: m.ClientCameraScanner,
  }))
);
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Keyboard,
  Loader2,
  PackageCheck,
  QrCode,
  Search,
  ShoppingBag,
  Store,
} from 'lucide-react';
import { cn } from 'cn';
import { getErrorMessage } from '@/lib/errors';

export interface MerchantOrderPickupViewProps {
  storeUid: string;
  storeName?: string;
  initialCode?: string;
  className?: string;
}

/**
 * Dedicated merchant page view for Click & Collect order pickup (SLE-52 / SLE-352).
 * Typically reached from `LookupOrderPickupDialog` with `?code=...` after scanning a QR
 * or entering a pickup code, or directly to scan and confirm a parcel pickup.
 */
export function MerchantOrderPickupView({
  storeUid,
  storeName,
  initialCode,
  className,
}: MerchantOrderPickupViewProps) {
  const [mode, setMode] = React.useState<'qr' | 'manual'>('qr');
  const [pickupCode, setPickupCode] = React.useState(initialCode ?? '');
  const [fieldError, setFieldError] = React.useState<string | null>(null);
  const [isLookingUp, setIsLookingUp] = React.useState(Boolean(initialCode));
  const [isConfirming, setIsConfirming] = React.useState(false);
  const [matchedOrder, setMatchedOrder] = React.useState<MerchantStoreOrderResponse | null>(null);
  const [verifiedCode, setVerifiedCode] = React.useState('');
  const [confirmedOrder, setConfirmedOrder] = React.useState<MerchantStoreOrderResponse | null>(
    null
  );

  const initialLookupTriggeredRef = React.useRef(false);
  const isLookingUpRef = React.useRef(false);

  const handleLookup = React.useCallback(
    async (rawCode: string) => {
      if (isLookingUpRef.current) return;
      setFieldError(null);

      const parsed = confirmPickupCodeSchema.safeParse({ pickupCode: rawCode });
      if (!parsed.success) {
        const msg = parsed.error.issues[0]?.message ?? 'Code de retrait invalide.';
        if (mode === 'manual') {
          setFieldError(msg);
        } else {
          toast.error(msg);
        }
        setIsLookingUp(false);
        return;
      }

      try {
        isLookingUpRef.current = true;
        setIsLookingUp(true);
        const found = await lookupMerchantOrderByPickupCode(storeUid, parsed.data.pickupCode);
        setMatchedOrder(found);
        setVerifiedCode(parsed.data.pickupCode);
        setConfirmedOrder(null);
      } catch (err: unknown) {
        setMatchedOrder(null);
        setVerifiedCode('');
        toast.error(
          getErrorMessage(err, 'Aucune commande prête trouvée pour ce code.'),
          initialCode
            ? {
                action: {
                  label: 'Réessayer',
                  onClick: () => void handleLookup(rawCode),
                },
              }
            : undefined
        );
      } finally {
        isLookingUpRef.current = false;
        setIsLookingUp(false);
      }
    },
    [storeUid, initialCode, mode]
  );

  React.useEffect(() => {
    if (!initialCode || initialLookupTriggeredRef.current) return;
    initialLookupTriggeredRef.current = true;
    void handleLookup(initialCode);
  }, [initialCode, handleLookup]);

  const handleConfirm = React.useCallback(async () => {
    if (!matchedOrder || !verifiedCode || isConfirming) return;
    try {
      setIsConfirming(true);
      const updated = await markMerchantOrderPickedUp(
        storeUid,
        matchedOrder.orderReference,
        verifiedCode
      );
      setConfirmedOrder(updated);
      setMatchedOrder(null);
      setVerifiedCode('');
      toast.success(`Retrait confirmé pour la commande ${updated.orderReference}.`);
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, 'Impossible de confirmer le retrait de la commande.'));
    } finally {
      setIsConfirming(false);
    }
  }, [storeUid, matchedOrder, verifiedCode, isConfirming]);

  const handleReset = React.useCallback(() => {
    setMatchedOrder(null);
    setConfirmedOrder(null);
    setVerifiedCode('');
    setPickupCode('');
    setFieldError(null);
  }, []);

  return (
    <div className={cn('flex flex-col items-center gap-6 w-full max-w-2xl mx-auto', className)}>
      {/* Confirmed success state */}
      {confirmedOrder && (
        <Card className="w-full border-emerald-500/30 bg-card shadow-md">
          <CardHeader className="text-center pb-3">
            <div className="mx-auto size-12 rounded-full bg-emerald-500/10 flex items-center justify-center mb-2">
              <CheckCircle2 className="size-6 text-emerald-600 dark:text-emerald-400" />
            </div>
            <CardTitle className="text-xl font-bold text-foreground">Retrait confirmé</CardTitle>
            <CardDescription>
              La commande{' '}
              <span className="font-mono font-semibold text-foreground">
                {confirmedOrder.orderReference}
              </span>{' '}
              a bien été remise au client.
            </CardDescription>
          </CardHeader>

          <CardContent className="text-center text-xs text-muted-foreground">
            {storeName && (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-muted">
                <Store className="size-3.5 text-primary" />
                <span>{storeName}</span>
              </div>
            )}
          </CardContent>

          <CardFooter className="flex flex-wrap justify-center gap-2 pt-2">
            <a
              href={ROUTES.storeOrders(storeUid)}
              className={buttonVariants({ variant: 'outline' })}
            >
              <ArrowLeft className="size-4 mr-1.5" />
              Retour aux commandes
            </a>
            <Button type="button" onClick={handleReset} className="gap-1.5">
              <QrCode className="size-4" />
              <span>Scanner un autre colis</span>
            </Button>
          </CardFooter>
        </Card>
      )}

      {/* Initial lookup loading skeleton */}
      {!confirmedOrder && !matchedOrder && isLookingUp && initialCode && (
        <Card className="w-full border-border bg-card shadow-md">
          <CardHeader className="space-y-2">
            <Skeleton className="h-5 w-44" />
            <Skeleton className="h-7 w-64" />
            <Skeleton className="h-4 w-80" />
          </CardHeader>
          <CardContent className="space-y-3">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-12 w-full" />
          </CardContent>
        </Card>
      )}

      {/* Matched order review & confirmation */}
      {!confirmedOrder && matchedOrder && (
        <Card className="w-full border-border bg-card shadow-md">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
              <Badge
                variant="outline"
                className="gap-1.5 border-primary/30 text-primary bg-primary/5 text-xs py-0.5"
              >
                <PackageCheck className="size-3.5 text-primary" />
                <span>Retrait Click &amp; Collect</span>
              </Badge>

              {storeName && (
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-medium">
                  <Store className="size-3.5 text-primary" />
                  <span className="truncate max-w-[200px]">{storeName}</span>
                </div>
              )}
            </div>

            <CardTitle className="text-xl font-bold flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono">{matchedOrder.orderReference}</span>
              <Badge variant="secondary" className="font-mono font-bold tracking-wider">
                Code : {verifiedCode}
              </Badge>
            </CardTitle>
            <CardDescription>
              Vérifiez les articles à remettre au client puis confirmez le retrait en boutique.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="p-4 rounded-xl border border-border bg-muted/30 space-y-3 text-sm">
              {matchedOrder.clientCode && (
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Identifiant client</span>
                  <Badge variant="outline" className="font-mono">
                    {matchedOrder.clientCode}
                  </Badge>
                </div>
              )}

              <Separator />

              <div className="divide-y divide-border/50">
                {matchedOrder.items.map((item) => (
                  <div key={item.uid} className="py-2 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <ShoppingBag className="size-4 text-muted-foreground shrink-0" />
                      <span className="font-medium truncate">{item.productName}</span>
                      <Badge variant="outline" className="text-xs px-1.5 py-0 h-5 shrink-0">
                        x{item.quantity}
                      </Badge>
                    </div>
                    <span className="font-mono font-semibold shrink-0">
                      {formatMoney(item.totalPrice)}
                    </span>
                  </div>
                ))}
              </div>

              <Separator />

              <div className="flex items-center justify-between font-semibold">
                <span>Total commerce</span>
                <span className="font-mono text-emerald-600 dark:text-emerald-400">
                  {formatMoney(matchedOrder.storeSubtotal)}
                </span>
              </div>
            </div>
          </CardContent>

          <CardFooter className="flex flex-wrap justify-between gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleReset}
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
          </CardFooter>
        </Card>
      )}

      {/* Standalone scan / lookup fallback when no code or after reset/error */}
      {!confirmedOrder && !matchedOrder && !(isLookingUp && initialCode) && (
        <Card className="w-full border-border bg-card shadow-md">
          <CardHeader className="text-center pb-4">
            <div className="flex items-center justify-between gap-2 mb-2">
              <Badge
                variant="outline"
                className="gap-1.5 border-primary/30 text-primary bg-primary/5 text-xs py-0.5"
              >
                <PackageCheck className="size-3.5 text-primary" />
                <span>Retrait Click &amp; Collect</span>
              </Badge>

              {storeName && (
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-medium">
                  <Store className="size-3.5 text-primary" />
                  <span className="truncate max-w-[180px]">{storeName}</span>
                </div>
              )}
            </div>

            <CardTitle className="text-xl sm:text-2xl font-bold flex items-center justify-center gap-2 text-foreground">
              <QrCode className="size-6 text-primary" />
              <span>Valider un retrait de colis</span>
            </CardTitle>
            <CardDescription className="text-xs sm:text-sm text-muted-foreground max-w-md mx-auto">
              Scannez le QR code du client ou saisissez son code de retrait pour afficher la
              commande.
            </CardDescription>

            <div className="flex items-center justify-center pt-3">
              <div className="inline-flex items-center p-1 bg-muted rounded-xl border border-border">
                <Button
                  type="button"
                  variant={mode === 'qr' ? 'default' : 'ghost'}
                  size="sm"
                  onClick={() => {
                    setMode('qr');
                    setFieldError(null);
                  }}
                  className="h-8 text-xs gap-1.5 px-4 rounded-lg"
                >
                  <Camera className="size-3.5" />
                  <span>Scan Caméra</span>
                </Button>
                <Button
                  type="button"
                  variant={mode === 'manual' ? 'default' : 'ghost'}
                  size="sm"
                  onClick={() => {
                    setMode('manual');
                    setFieldError(null);
                  }}
                  className="h-8 text-xs gap-1.5 px-4 rounded-lg"
                >
                  <Keyboard className="size-3.5" />
                  <span>Saisie Manuelle</span>
                </Button>
              </div>
            </div>
          </CardHeader>

          <CardContent className="flex flex-col items-center gap-6 pt-2 pb-6">
            {mode === 'qr' ? (
              <React.Suspense fallback={<Skeleton className="h-64 w-full rounded-xl" />}>
                <ClientCameraScanner
                  onScanSuccess={(decoded) => void handleLookup(decoded)}
                  isProcessing={isLookingUp}
                  className="w-full"
                />
              </React.Suspense>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleLookup(pickupCode);
                }}
                className="w-full max-w-sm space-y-4"
              >
                <div className="space-y-2">
                  <Label htmlFor="page-pickup-code">Code de retrait</Label>
                  <Input
                    id="page-pickup-code"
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

                <Button type="submit" disabled={isLookingUp} className="w-full gap-1.5">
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
              </form>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
