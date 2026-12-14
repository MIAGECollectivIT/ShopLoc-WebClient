import type { MerchantStoreOrderResponse } from '@/types/order';
import { formatDateTimeFr, formatMoney } from '@/lib/format';
import { evaluatePickupDeadline } from '@/lib/pickup-deadline';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  AlertCircle,
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  Gift,
  Loader2,
  PackageCheck,
  Sparkles,
} from 'lucide-react';

export interface MerchantOrderCardProps {
  order: MerchantStoreOrderResponse;
  isRevoked?: boolean;
  isConfirmingPickup: boolean;
  onOpenValidateDialog: (order: MerchantStoreOrderResponse) => void;
  onConfirmPickup: (order: MerchantStoreOrderResponse) => void;
}

export function MerchantOrderCardSkeleton() {
  return (
    <Card className="border-border bg-card shadow-xs overflow-hidden">
      <CardHeader className="p-4 pb-3 border-b border-border/50 bg-muted/20">
        <div className="flex items-center justify-between gap-2">
          <div className="space-y-1.5">
            <Skeleton className="h-4 w-44" />
            <Skeleton className="h-3.5 w-32" />
          </div>
          <Skeleton className="h-6 w-28 rounded-full" />
        </div>
      </CardHeader>
      <CardContent className="p-4 space-y-2.5">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-4 w-1/2" />
      </CardContent>
      <CardFooter className="p-4 pt-3 border-t border-border/40 bg-muted/10 flex items-center justify-between gap-2">
        <Skeleton className="h-5 w-24" />
        <Skeleton className="h-8 w-44 rounded-lg" />
      </CardFooter>
    </Card>
  );
}

export function MerchantOrderCard({
  order,
  isRevoked = false,
  isConfirmingPickup,
  onOpenValidateDialog,
  onConfirmPickup,
}: MerchantOrderCardProps) {
  const isPendingPrep = order.pickupStatus === 'PENDING_PREPARATION';
  const isReady = order.pickupStatus === 'READY_FOR_PICKUP';
  const isPickedUp = order.pickupStatus === 'PICKED_UP';
  const deadlineInfo = evaluatePickupDeadline(order.pickupDeadline);
  const isApproaching = deadlineInfo.urgency === 'urgent' || deadlineInfo.urgency === 'approaching';
  const isOverdue = deadlineInfo.urgency === 'overdue';

  return (
    <article aria-label={`Commande ${order.orderReference}`}>
      <Card
        className={`border-border bg-card shadow-xs overflow-hidden transition-colors ${
          isPendingPrep
            ? 'border-l-4 border-l-amber-500'
            : isReady && isOverdue
              ? 'border-l-4 border-l-destructive'
              : isReady
                ? 'border-l-4 border-l-emerald-500'
                : ''
        }`}
      >
        <CardHeader className="p-4 pb-3 border-b border-border/50 bg-muted/20">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="font-mono font-bold text-sm text-foreground">
                  {order.orderReference}
                </CardTitle>
                {order.clientCode && (
                  <Badge variant="outline" className="font-mono text-[11px] px-2 py-0">
                    Client : {order.clientCode}
                  </Badge>
                )}
              </div>
              <CardDescription className="text-xs flex flex-wrap items-center gap-1.5">
                <Clock className="size-3 shrink-0" />
                <span>Commandée le {formatDateTimeFr(order.createdAt)}</span>
                {order.customerEmail && (
                  <>
                    <span>&bull;</span>
                    <span className="font-medium text-foreground/80">{order.customerEmail}</span>
                  </>
                )}
              </CardDescription>
            </div>

            <div className="flex items-center gap-1.5">
              {isPendingPrep && (
                <Badge
                  variant="outline"
                  className="bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30 gap-1 font-semibold text-xs"
                >
                  <Clock className="size-3" />À préparer
                </Badge>
              )}
              {isReady && (
                <Badge className="bg-emerald-600 text-white gap-1 font-semibold text-xs">
                  <CheckCircle2 className="size-3" />
                  Prête &bull; Client notifié
                </Badge>
              )}
              {isPickedUp && (
                <Badge
                  variant="secondary"
                  className="gap-1 font-semibold text-xs text-blue-700 dark:text-blue-300 bg-blue-500/15 border border-blue-500/25"
                >
                  <PackageCheck className="size-3" />
                  Retirée en boutique
                </Badge>
              )}
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-4 space-y-3">
          {isReady && order.pickupDeadline && (
            <div
              className={`p-2.5 rounded-lg border text-xs flex flex-wrap items-center justify-between gap-2 ${
                isOverdue
                  ? 'bg-destructive/10 border-destructive/30 text-destructive'
                  : isApproaching
                    ? 'bg-amber-500/10 border-amber-500/30 text-amber-900 dark:text-amber-200'
                    : 'bg-emerald-500/10 border-emerald-500/25 text-emerald-900 dark:text-emerald-200'
              }`}
            >
              <div className="flex items-center gap-2 font-medium">
                {isOverdue ? (
                  <AlertCircle className="size-4 shrink-0" />
                ) : isApproaching ? (
                  <AlertTriangle className="size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                ) : (
                  <CalendarClock className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                )}
                <span>
                  Retrait attendu avant le <strong>{deadlineInfo.formattedDeadline}</strong>
                </span>
              </div>
              {deadlineInfo.remainingLabel && (
                <Badge
                  variant={isOverdue ? 'destructive' : 'outline'}
                  className="text-[10px] font-mono font-semibold"
                >
                  {deadlineInfo.remainingLabel}
                </Badge>
              )}
            </div>
          )}

          {isPickedUp && order.pickedUpAt && (
            <p className="text-xs text-blue-600 dark:text-blue-400 font-medium flex items-center gap-1.5">
              <PackageCheck className="size-3.5 shrink-0" />
              <span>Remise au client le {formatDateTimeFr(order.pickedUpAt)}</span>
            </p>
          )}

          <div className="divide-y divide-border/50 rounded-lg border border-border/60 bg-muted/15 px-3">
            {order.items.map((item) => {
              const isGift = item.itemType === 'GIFT';
              const isFreeOffer = !isGift && item.unitPrice === 0;
              return (
                <div
                  key={item.uid}
                  className="py-2 flex items-center justify-between gap-3 text-xs sm:text-sm"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="inline-flex items-center justify-center min-w-7 h-6 px-1.5 rounded-md bg-primary/10 text-primary font-mono font-bold text-xs shrink-0">
                      {item.quantity}&times;
                    </span>
                    <span className="font-medium text-foreground truncate">{item.productName}</span>
                    {isGift && (
                      <Badge
                        variant="secondary"
                        className="gap-1 text-[10px] bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30 shrink-0"
                      >
                        <Gift className="size-3" />
                        Lot fidélité
                      </Badge>
                    )}
                    {isFreeOffer && (
                      <Badge
                        variant="outline"
                        className="gap-1 text-[10px] border-emerald-500/30 text-emerald-700 dark:text-emerald-300 shrink-0"
                      >
                        <Sparkles className="size-3" />
                        Offert
                      </Badge>
                    )}
                  </div>
                  <span className="font-mono font-semibold text-xs text-foreground shrink-0">
                    {isGift ? `${item.pointsCost || 0} pts` : formatMoney(item.totalPrice)}
                  </span>
                </div>
              );
            })}
          </div>
        </CardContent>

        <CardFooter className="p-4 pt-3 border-t border-border/50 bg-muted/10 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-muted-foreground">
            Sous-total boutique ({order.storeItemCount} art.) :{' '}
            <strong className="font-mono text-sm text-foreground">
              {formatMoney(order.storeSubtotal)}
            </strong>
          </div>

          <div className="flex flex-wrap items-center gap-2 ml-auto">
            {isPendingPrep && (
              <Button
                type="button"
                size="sm"
                disabled={isRevoked}
                onClick={() => onOpenValidateDialog(order)}
                className="gap-1.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-semibold cursor-pointer shadow-xs"
              >
                <CalendarClock className="size-3.5" />
                <span>Commande prête &bull; Fixer le délai</span>
              </Button>
            )}

            {isReady && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isRevoked || isConfirmingPickup}
                  onClick={() => onOpenValidateDialog(order)}
                  className="gap-1.5 text-xs cursor-pointer"
                >
                  <CalendarClock className="size-3.5" />
                  <span>Modifier le délai</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={isRevoked || isConfirmingPickup}
                  onClick={() => onConfirmPickup(order)}
                  className="gap-1.5 text-xs bg-blue-600 hover:bg-blue-700 text-white font-semibold cursor-pointer shadow-xs"
                >
                  {isConfirmingPickup ? (
                    <>
                      <Loader2 className="size-3.5 animate-spin" />
                      <span>Validation...</span>
                    </>
                  ) : (
                    <>
                      <PackageCheck className="size-3.5" />
                      <span>Marquer comme retirée</span>
                    </>
                  )}
                </Button>
              </>
            )}
          </div>
        </CardFooter>
      </Card>
    </article>
  );
}
