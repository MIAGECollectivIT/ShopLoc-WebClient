import type { OrderStoreSummaryResponse } from '@/types/order';
import { formatDateTimeFr } from '@/lib/format';
import { evaluatePickupDeadline } from '@/lib/pickup-deadline';
import { Badge } from '@/components/ui/badge';
import {
  AlertCircle,
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  PackageCheck,
} from 'lucide-react';

export { evaluatePickupDeadline } from '@/lib/pickup-deadline';

export interface StorePickupStatusBadgeProps {
  summary: OrderStoreSummaryResponse;
  orderStatus?: string;
  compact?: boolean;
}

export function StorePickupStatusBadge({
  summary,
  orderStatus,
  compact = false,
}: StorePickupStatusBadgeProps) {
  const normalizedOrder = (orderStatus || '').toUpperCase();
  if (normalizedOrder !== 'PAID' && normalizedOrder !== 'COMPLETED' && !summary.pickupStatus) {
    return null;
  }

  const effectiveStatus =
    summary.pickupStatus || (normalizedOrder === 'COMPLETED' ? 'PICKED_UP' : 'PENDING_PREPARATION');

  if (effectiveStatus === 'PICKED_UP') {
    const pickedDate = summary.pickedUpAt ? formatDateTimeFr(summary.pickedUpAt) : null;
    return (
      <Badge
        variant="secondary"
        className="gap-1 text-[11px] bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/25 font-medium"
      >
        <PackageCheck className="size-3 shrink-0" />
        <span>{pickedDate ? `Retirée le ${pickedDate}` : 'Articles retirés'}</span>
      </Badge>
    );
  }

  if (effectiveStatus === 'READY_FOR_PICKUP') {
    const evalRes = evaluatePickupDeadline(summary.pickupDeadline);

    if (compact) {
      if (evalRes.urgency === 'overdue') {
        return (
          <Badge variant="destructive" className="gap-1 text-[11px] font-semibold">
            <AlertCircle className="size-3 shrink-0" />
            <span>Délai dépassé ({evalRes.formattedDeadline})</span>
          </Badge>
        );
      }
      if (evalRes.urgency === 'urgent' || evalRes.urgency === 'approaching') {
        return (
          <Badge
            variant="outline"
            className="gap-1 text-[11px] bg-amber-500/15 text-amber-800 dark:text-amber-200 border-amber-500/40 font-semibold"
          >
            <AlertTriangle className="size-3 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>Prête &bull; Avant {evalRes.formattedDeadline}</span>
          </Badge>
        );
      }
      return (
        <Badge className="gap-1 text-[11px] bg-emerald-600 text-white font-semibold">
          <CheckCircle2 className="size-3 shrink-0" />
          <span>
            {evalRes.formattedDeadline
              ? `Prête • Avant ${evalRes.formattedDeadline}`
              : 'Prête au retrait'}
          </span>
        </Badge>
      );
    }

    return (
      <div
        className={`mt-2 p-2.5 rounded-lg border text-xs flex flex-wrap items-center justify-between gap-2 ${
          evalRes.urgency === 'overdue'
            ? 'bg-destructive/10 border-destructive/30 text-destructive'
            : evalRes.urgency === 'urgent' || evalRes.urgency === 'approaching'
              ? 'bg-amber-500/10 border-amber-500/35 text-amber-900 dark:text-amber-200'
              : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-900 dark:text-emerald-200'
        }`}
      >
        <div className="flex items-center gap-2 font-medium">
          {evalRes.urgency === 'overdue' ? (
            <AlertCircle className="size-4 shrink-0" />
          ) : evalRes.urgency === 'urgent' || evalRes.urgency === 'approaching' ? (
            <AlertTriangle className="size-4 shrink-0 text-amber-600 dark:text-amber-400" />
          ) : (
            <CalendarClock className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          )}
          <span>
            <strong>Commande prête !</strong>{' '}
            {evalRes.formattedDeadline
              ? `À retirer avant le ${evalRes.formattedDeadline}`
              : 'Disponible en boutique'}
          </span>
        </div>

        {evalRes.remainingLabel && (
          <Badge
            variant={evalRes.urgency === 'overdue' ? 'destructive' : 'outline'}
            className="text-[10px] font-mono font-semibold"
          >
            {evalRes.remainingLabel}
          </Badge>
        )}
      </div>
    );
  }

  if (compact) {
    return (
      <Badge
        variant="outline"
        className="gap-1 text-[11px] bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/30 font-medium"
      >
        <Clock className="size-3 shrink-0" />
        <span>En préparation</span>
      </Badge>
    );
  }

  return (
    <div className="mt-2 p-2.5 rounded-lg bg-muted/50 border border-border/60 text-xs text-muted-foreground flex items-center gap-2">
      <Clock className="size-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
      <span>
        En cours de préparation par le commerçant — vous serez notifié dès que le créneau limite de
        retrait sera fixé.
      </span>
    </div>
  );
}
