import * as React from 'react';
import type { MerchantStoreOrderResponse } from '@/types/order';
import type { Store } from '@/types/store';
import { formatMoney } from '@/lib/format';
import {
  buildSmartPickupPresets,
  checkPickupScheduleWarning,
  toLocalDateInput,
  toLocalTimeInput,
  type QuickPickupPreset,
} from '@/lib/pickup-deadline';
import {
  orderPickupFormSchema,
  toIsoPickupDeadline,
  type OrderPickupFormValues,
} from '@/lib/validation/orderPickup';
import { validateMerchantOrderReady } from '@/lib/api';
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
import {
  AlertCircle,
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Loader2,
  Mail,
  Sparkles,
} from 'lucide-react';

export interface ValidateOrderPickupDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  order: MerchantStoreOrderResponse | null;
  store: Store;
  onValidated: (updated: MerchantStoreOrderResponse) => void;
}

export function ValidateOrderPickupDialog({
  open,
  onOpenChange,
  order,
  store,
  onValidated,
}: ValidateOrderPickupDialogProps) {
  const isUpdatingDeadline = order?.pickupStatus === 'READY_FOR_PICKUP';

  const presets = React.useMemo(
    () => (open ? buildSmartPickupPresets(store, new Date()) : []),
    [store, open]
  );

  const [values, setValues] = React.useState<OrderPickupFormValues>({
    date: '',
    time: '',
  });
  const [fieldErrors, setFieldErrors] = React.useState<{ date?: string; time?: string }>({});
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (!open || !order) return;
    setFieldErrors({});
    setSubmitError(null);

    if (order.pickupDeadline) {
      const existing = new Date(order.pickupDeadline);
      if (!Number.isNaN(existing.getTime()) && existing.getTime() > Date.now()) {
        setValues({
          date: toLocalDateInput(existing),
          time: toLocalTimeInput(existing),
        });
        return;
      }
    }

    const defaultPreset = presets[0];
    if (defaultPreset) {
      setValues({ date: defaultPreset.date, time: defaultPreset.time });
    } else {
      const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
      setValues({ date: toLocalDateInput(tomorrow), time: '18:00' });
    }
  }, [open, order, presets]);

  const scheduleWarning = React.useMemo(
    () => checkPickupScheduleWarning(store, values.date, values.time),
    [store, values.date, values.time]
  );

  const formattedPreview = React.useMemo(() => {
    if (!values.date || !values.time) return null;
    const d = new Date(`${values.date}T${values.time}:00`);
    if (Number.isNaN(d.getTime())) return null;
    return d.toLocaleString('fr-FR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      hour: '2-digit',
      minute: '2-digit',
    });
  }, [values.date, values.time]);

  const handleApplyPreset = React.useCallback((preset: QuickPickupPreset) => {
    setValues({ date: preset.date, time: preset.time });
    setFieldErrors({});
    setSubmitError(null);
  }, []);

  const handleSubmit = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!order || isSubmitting) return;

    setFieldErrors({});
    setSubmitError(null);

    const parsed = orderPickupFormSchema.safeParse(values);
    if (!parsed.success) {
      const nextErrors: { date?: string; time?: string } = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (field === 'date' && !nextErrors.date) nextErrors.date = issue.message;
        if (field === 'time' && !nextErrors.time) nextErrors.time = issue.message;
      }
      setFieldErrors(nextErrors);
      return;
    }

    try {
      setIsSubmitting(true);
      const isoDeadline = toIsoPickupDeadline(parsed.data);
      const updated = await validateMerchantOrderReady(
        store.uid,
        order.orderReference,
        isoDeadline
      );
      onValidated(updated);
      onOpenChange(false);
    } catch (err: unknown) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Impossible d'enregistrer la date limite de retrait. Veuillez réessayer."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const minDateStr = toLocalDateInput(new Date());

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base sm:text-lg font-bold">
            <CalendarClock className="size-5 text-primary shrink-0" />
            <span>
              {isUpdatingDeadline
                ? 'Modifier le délai limite de retrait'
                : 'Commande prête — Fixer le délai de retrait'}
            </span>
          </DialogTitle>
          <DialogDescription className="text-xs sm:text-sm">
            {order ? (
              <>
                Commande{' '}
                <span className="font-mono font-semibold text-foreground">
                  {order.orderReference}
                </span>{' '}
                &bull; {order.storeItemCount} article{order.storeItemCount > 1 ? 's' : ''} (
                {formatMoney(order.storeSubtotal)})
              </>
            ) : (
              'Définissez la date et heure limite avant laquelle le client doit récupérer ses articles.'
            )}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-1" noValidate>
          {presets.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                  <Sparkles className="size-3.5 text-primary" />
                  <span>Suggestions rapides selon vos horaires</span>
                </Label>
                <Badge variant="outline" className="text-[10px] font-normal">
                  1 clic
                </Badge>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {presets.map((preset) => {
                  const isSelected = values.date === preset.date && values.time === preset.time;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleApplyPreset(preset)}
                      className={`flex flex-col items-start p-2.5 rounded-lg border text-left transition-all cursor-pointer focus-visible:ring-2 focus-visible:ring-ring ${
                        isSelected
                          ? 'border-primary bg-primary/10 text-foreground shadow-2xs'
                          : 'border-border bg-muted/30 hover:bg-muted/70 text-foreground'
                      }`}
                    >
                      <span className="text-xs font-semibold leading-tight">{preset.label}</span>
                      <span className="text-[11px] font-mono text-muted-foreground mt-0.5">
                        {preset.sublabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="pickup-deadline-date" className="text-xs font-semibold">
                Date limite <span className="text-destructive">*</span>
              </Label>
              <Input
                id="pickup-deadline-date"
                type="date"
                min={minDateStr}
                value={values.date}
                disabled={isSubmitting}
                aria-invalid={Boolean(fieldErrors.date)}
                onChange={(e) => {
                  setValues((prev) => ({ ...prev, date: e.target.value }));
                  if (fieldErrors.date) setFieldErrors((prev) => ({ ...prev, date: undefined }));
                }}
                className="text-xs sm:text-sm"
              />
              {fieldErrors.date && (
                <p className="text-destructive text-xs font-medium">{fieldErrors.date}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pickup-deadline-time" className="text-xs font-semibold">
                Heure limite <span className="text-destructive">*</span>
              </Label>
              <Input
                id="pickup-deadline-time"
                type="time"
                value={values.time}
                disabled={isSubmitting}
                aria-invalid={Boolean(fieldErrors.time)}
                onChange={(e) => {
                  setValues((prev) => ({ ...prev, time: e.target.value }));
                  if (fieldErrors.time) setFieldErrors((prev) => ({ ...prev, time: undefined }));
                }}
                className="text-xs sm:text-sm font-mono"
              />
              {fieldErrors.time && (
                <p className="text-destructive text-xs font-medium">{fieldErrors.time}</p>
              )}
            </div>
          </div>

          {scheduleWarning && (
            <div
              role="status"
              className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs flex items-start gap-2"
            >
              <AlertTriangle className="size-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
              <span>{scheduleWarning}</span>
            </div>
          )}

          {formattedPreview && (
            <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-900 dark:text-emerald-200 flex items-start gap-2.5">
              <Mail className="size-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
              <div className="space-y-0.5 leading-relaxed">
                <p className="font-semibold">Notification automatique au client</p>
                <p className="text-emerald-800/90 dark:text-emerald-300/90">
                  Un e-mail (avec QR Code et bon de retrait PDF) ainsi qu'une alerte dans
                  l'application informeront le client d'un retrait avant le{' '}
                  <strong>{formattedPreview}</strong>.
                </p>
              </div>
            </div>
          )}

          {submitError && (
            <div
              role="alert"
              className="p-2.5 rounded-lg bg-destructive/10 border border-destructive/30 text-destructive text-xs flex items-center gap-2"
            >
              <AlertCircle className="size-4 shrink-0" />
              <span>{submitError}</span>
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSubmitting}
              onClick={() => onOpenChange(false)}
            >
              Annuler
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={isSubmitting}
              className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  <span>Envoi en cours...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="size-3.5" />
                  <span>
                    {isUpdatingDeadline
                      ? 'Mettre à jour & notifier'
                      : 'Valider & notifier le client'}
                  </span>
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
