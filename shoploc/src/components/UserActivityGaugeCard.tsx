import * as React from 'react';
import type { UserActivityEvaluation, UserVfpStatus, UserVfpProgress } from '@/types/loyalty';
import {
  getUserActivityEvaluation,
  getUserVfpStatus,
  getUserVfpProgress,
  getUserPaymentTransactions,
} from '@/lib/api';
import {
  calculateVfpRevocationForecast,
  formatRevocationCountdown,
  type VfpRevocationForecast,
} from '@/lib/vfp';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { VfpBadge } from './VfpBadge';
import { LoadErrorState } from '@/components/ui/load-error-state';
import { toast } from '@/lib/toast';
import {
  Sparkles,
  Info,
  TrendingUp,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ArrowRight,
  CalendarClock,
} from 'lucide-react';

interface UserActivityGaugeCardProps {
  userId: string;
  initialData?: UserActivityEvaluation | null;
  initialVfpStatus?: UserVfpStatus | null;
  onOpenBenefitsModal?: (forecast?: VfpRevocationForecast | null) => void;
  onForecastChange?: (forecast: VfpRevocationForecast | null) => void;
}

export function UserActivityGaugeCard({
  userId,
  initialData,
  initialVfpStatus,
  onOpenBenefitsModal,
  onForecastChange,
}: UserActivityGaugeCardProps) {
  const [evaluation, setEvaluation] = React.useState<UserActivityEvaluation | null>(
    initialData || null
  );
  const [vfpStatus, setVfpStatus] = React.useState<UserVfpStatus | null>(initialVfpStatus || null);
  const [vfpProgress, setVfpProgress] = React.useState<UserVfpProgress | null>(null);
  const [revocationForecast, setRevocationForecast] = React.useState<VfpRevocationForecast | null>(
    null
  );
  const [isLoading, setIsLoading] = React.useState(!initialData);
  const [hasLoadError, setHasLoadError] = React.useState(false);
  const loadSeqRef = React.useRef(0);

  const loadActivity = React.useCallback(async () => {
    if (!userId) {
      setIsLoading(false);
      return;
    }

    const seq = ++loadSeqRef.current;
    setIsLoading(true);
    setHasLoadError(false);

    try {
      // Fetch consolidated VFP progress from Loyalty Service
      const [progressRes, evalRes, statusRes] = await Promise.allSettled([
        getUserVfpProgress(userId),
        getUserActivityEvaluation(userId),
        getUserVfpStatus(userId),
      ]);

      if (loadSeqRef.current !== seq) return;

      const progressData = progressRes.status === 'fulfilled' ? progressRes.value : null;
      const evalData = evalRes.status === 'fulfilled' ? evalRes.value : null;
      const statusData = statusRes.status === 'fulfilled' ? statusRes.value : null;

      if (!progressData && !evalData && !statusData) {
        const firstRejection =
          progressRes.status === 'rejected'
            ? progressRes.reason
            : evalRes.status === 'rejected'
              ? evalRes.reason
              : statusRes.status === 'rejected'
                ? statusRes.reason
                : null;
        setHasLoadError(true);
        toast.fromError(
          firstRejection,
          "Impossible de récupérer l'évaluation d'activité fidélité.",
          {
            id: 'user-activity-load-error',
            action: { label: 'Réessayer', onClick: () => void loadActivity() },
          }
        );
        return;
      }

      let forecast: VfpRevocationForecast | null = null;

      if (progressData) {
        setVfpProgress(progressData);
        if (evalData) {
          setEvaluation(evalData);
        } else {
          setEvaluation({
            userId: progressData.userId,
            transactionCount: progressData.currentTransactionCount,
            threshold: progressData.threshold,
            isEligibleVfp: progressData.currentTransactionCount >= progressData.threshold,
            windowStart: progressData.windowStart,
            windowEnd: progressData.windowEnd,
          });
        }

        if (statusData) {
          setVfpStatus(statusData);
        }

        if (progressData.isVfp && progressData.estimatedRevocationDate) {
          const revDate = new Date(progressData.estimatedRevocationDate);
          const days = progressData.daysRemainingBeforeRevocation ?? 0;
          const hours = progressData.hoursRemainingBeforeRevocation ?? 0;
          forecast = {
            revocationDate: revDate,
            daysRemaining: days,
            hoursRemaining: hours,
            totalDaysCeil: Math.max(1, Math.ceil(days + hours / 24)),
            transactionsExpiringBeforeRevocation: progressData.expiringTransactionsCount || 1,
            criticalTransactionDate: new Date(revDate.getTime() - 15 * 24 * 60 * 60 * 1000),
          };
        }
      } else {
        // Fallback for older instances
        if (evalData) setEvaluation(evalData);
        if (statusData) setVfpStatus(statusData);
      }

      // Resilient fallback: calculate directly from Sales transactions if VFP is active but forecast is missing
      const isVfpActiveMember =
        progressData?.isVfp ?? statusData?.isVfp ?? Boolean(evalData?.isEligibleVfp);
      if (isVfpActiveMember && !forecast) {
        const start = evalData?.windowStart || new Date(Date.now() - 15 * 86400000).toISOString();
        const end = evalData?.windowEnd || new Date().toISOString();
        const txList = await getUserPaymentTransactions(userId, start, end).catch(() => []);
        if (txList.length > 0) {
          forecast = calculateVfpRevocationForecast(txList, evalData?.threshold ?? 10);
        }
      }

      if (loadSeqRef.current === seq) {
        setRevocationForecast(forecast);
        onForecastChange?.(forecast);
      }
    } catch (err) {
      if (loadSeqRef.current === seq) {
        setHasLoadError(true);
        toast.fromError(err, "Impossible de récupérer l'évaluation d'activité.", {
          id: 'user-activity-load-error',
          action: { label: 'Réessayer', onClick: () => void loadActivity() },
        });
      }
    } finally {
      if (loadSeqRef.current === seq) {
        setIsLoading(false);
      }
    }
  }, [userId, onForecastChange]);

  React.useEffect(() => {
    void loadActivity();
    return () => {
      loadSeqRef.current += 1;
    };
  }, [loadActivity]);

  if (isLoading) {
    return (
      <Card className="shadow-xs border-primary/20">
        <CardHeader className="pb-3 border-b">
          <Skeleton className="h-5 w-48 mb-2" />
          <Skeleton className="h-3.5 w-64" />
        </CardHeader>
        <CardContent className="pt-4 space-y-4">
          <Skeleton className="h-4 w-full rounded-full" />
          <div className="flex justify-between">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-4 w-28" />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (hasLoadError || (!evaluation && !vfpProgress)) {
    return (
      <LoadErrorState
        compact
        title="Activité récente et statut VFP indisponibles"
        onRetry={() => void loadActivity()}
      />
    );
  }

  const transactionCount =
    vfpProgress?.currentTransactionCount ?? evaluation?.transactionCount ?? 0;
  const threshold = vfpProgress?.threshold ?? evaluation?.threshold ?? 10;
  const isVfpActive = vfpProgress?.isVfp ?? vfpStatus?.isVfp ?? Boolean(evaluation?.isEligibleVfp);
  const progressPercent = Math.min(
    100,
    Math.max(0, Math.round((transactionCount / threshold) * 100))
  );

  const remainingToQualify =
    vfpProgress?.remainingTransactionsToQualify ?? Math.max(0, threshold - transactionCount);
  const remainingToMaintain = vfpProgress?.remainingTransactionsToMaintain ?? 0;

  const formatDate = (isoString?: string | null) => {
    if (!isoString) return '—';
    try {
      const date = new Date(isoString);
      return date.toLocaleDateString('fr-FR', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return isoString;
    }
  };

  const formatDateTime = (date?: Date | string | null) => {
    if (!date) return '—';
    try {
      const d = typeof date === 'string' ? new Date(date) : date;
      return d.toLocaleDateString('fr-FR', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return String(date);
    }
  };

  return (
    <Card
      className={`shadow-xs transition-all overflow-hidden ${
        isVfpActive
          ? 'border-amber-500/40 bg-gradient-to-br from-amber-500/5 via-background to-emerald-500/5'
          : 'border-border/80'
      }`}
    >
      <CardHeader className="pb-3 border-b bg-muted/10">
        <div className="flex items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <div
                className={`size-8 rounded-lg flex items-center justify-center ${
                  isVfpActive
                    ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
                    : 'bg-primary/10 text-primary'
                }`}
              >
                {isVfpActive ? <Sparkles className="size-4" /> : <TrendingUp className="size-4" />}
              </div>
              <CardTitle className="text-base sm:text-lg flex items-center gap-2">
                <span>Activité & Statut VFP</span>
                <VfpBadge
                  isVfp={isVfpActive}
                  size="sm"
                  showInactive={true}
                  interactive={Boolean(onOpenBenefitsModal)}
                  onClick={
                    onOpenBenefitsModal ? () => onOpenBenefitsModal(revocationForecast) : undefined
                  }
                />
              </CardTitle>
            </div>
            <CardDescription className="text-xs">
              Évaluation dynamique de vos achats sur fenêtre glissante de 15 jours.
            </CardDescription>
          </div>

          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger
                type="button"
                className="size-8 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
                aria-label="En savoir plus sur le calcul du statut VFP"
              >
                <Info className="size-4" />
              </TooltipTrigger>
              <TooltipContent className="max-w-xs text-xs p-3 leading-relaxed">
                Le statut <strong>VFP (Very Faithful Person)</strong> est accordé dès 10
                transactions réalisées sur les 15 derniers jours glissants (J-15 à J). Toutes vos
                transactions validées (achats physiques en magasin ou commandes Click &amp; Collect)
                sont comptabilisées sans aucune limitation quotidienne.
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </CardHeader>

      <CardContent className="pt-4 space-y-4">
        {/* Status banner */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            {isVfpActive ? (
              <Badge className="bg-amber-600 hover:bg-amber-700 text-white font-medium text-xs gap-1.5 px-2.5 py-1">
                <CheckCircle2 className="size-3.5" />
                <span>Statut VFP Actif</span>
              </Badge>
            ) : (
              <Badge variant="secondary" className="font-medium text-xs gap-1 px-2 py-0.5">
                <Clock className="size-3" />
                <span>En progression</span>
              </Badge>
            )}

            <span className="text-sm font-semibold text-foreground">
              {transactionCount} / {threshold} transactions
            </span>
          </div>

          <div className="text-xs text-muted-foreground flex items-center gap-1.5">
            <span className="font-medium text-foreground/80">{progressPercent}%</span>
            <span>atteint</span>
          </div>
        </div>

        {/* Progress bar */}
        <div className="space-y-1.5">
          <div className="w-full h-3 rounded-full bg-muted/60 overflow-hidden p-0.5">
            <div
              className={`h-full rounded-full transition-all duration-700 ease-out ${
                isVfpActive
                  ? 'bg-gradient-to-r from-amber-500 to-emerald-500 shadow-xs'
                  : 'bg-primary'
              }`}
              style={{ width: `${progressPercent}%` }}
              role="progressbar"
              aria-valuenow={transactionCount}
              aria-valuemin={0}
              aria-valuemax={threshold}
            />
          </div>

          <div className="flex justify-between text-[11px] text-muted-foreground px-0.5">
            <span>0 transaction</span>
            <span className="font-medium">Seuil VFP : {threshold} tx</span>
          </div>
        </div>

        {/* Informative text & Window interval */}
        <div className="p-3 rounded-xl border bg-muted/20 text-xs space-y-3">
          {isVfpActive ? (
            <div className="space-y-2.5">
              {vfpStatus?.grantedAt && (
                <p className="text-muted-foreground text-[11px]">
                  Statut accordé le <strong>{formatDate(vfpStatus.grantedAt)}</strong>.
                </p>
              )}

              {/* Maintenance requirement indicator */}
              {remainingToMaintain > 0 && (
                <div className="flex items-start gap-2 p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-950 dark:text-emerald-200 text-xs">
                  <CheckCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
                  <div className="space-y-0.5">
                    <p className="font-semibold text-emerald-800 dark:text-emerald-300">
                      Maintien du statut VFP
                    </p>
                    <p className="text-[11px] leading-relaxed text-foreground/85">
                      Effectuez au moins{' '}
                      <strong className="text-foreground font-bold">
                        {remainingToMaintain} achat{remainingToMaintain > 1 ? 's' : ''}
                      </strong>{' '}
                      supplémentaire{remainingToMaintain > 1 ? 's' : ''} lors des prochains jours
                      pour maintenir votre statut sans interruption.
                    </p>
                  </div>
                </div>
              )}

              {/* Revocation countdown indicator */}
              {revocationForecast ? (
                <div className="p-2.5 rounded-lg border bg-amber-500/10 border-amber-500/30 text-amber-950 dark:text-amber-200 text-xs space-y-1.5">
                  <div className="flex items-center justify-between font-semibold">
                    <span className="flex items-center gap-1.5 text-amber-800 dark:text-amber-300">
                      <CalendarClock className="size-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                      <span>Compte à rebours avant expiration (perte du statut)</span>
                    </span>
                    <Badge className="bg-amber-600 text-white text-[10px] px-2 py-0 font-medium">
                      Dans {formatRevocationCountdown(revocationForecast)}
                    </Badge>
                  </div>
                  <p className="text-[11px] leading-relaxed text-foreground/80">
                    Sans nouvel achat d&apos;ici là, votre statut sera révoqué le{' '}
                    <strong>{formatDateTime(revocationForecast.revocationDate)}</strong> (vos{' '}
                    <strong>{revocationForecast.transactionsExpiringBeforeRevocation}</strong>{' '}
                    transaction
                    {revocationForecast.transactionsExpiringBeforeRevocation > 1 ? 's' : ''} les
                    plus anciennes sortiront de la fenêtre glissante des 15 jours).
                  </p>
                </div>
              ) : (
                <div className="p-2.5 rounded-lg border bg-muted/40 text-muted-foreground text-xs flex items-center gap-2">
                  <Clock className="size-3.5 shrink-0" />
                  <span>
                    Votre statut VFP est actif. Conservez au moins 10 achats sur 15 jours glissants
                    pour maintenir vos avantages sans interruption.
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-1.5">
              {/* Non-VFP progression counter */}
              <div className="flex items-start gap-2 p-2.5 rounded-lg bg-primary/10 border border-primary/20 text-xs">
                <TrendingUp className="size-4 shrink-0 text-primary mt-0.5" />
                <div className="space-y-0.5">
                  <p className="font-semibold text-foreground">Progression vers le statut VFP</p>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    Vous avez réalisé <strong>{transactionCount}</strong> achat
                    {transactionCount > 1 ? 's' : ''} sur les 15 derniers jours. Plus que{' '}
                    <strong className="text-foreground font-bold">{remainingToQualify}</strong>{' '}
                    achat{remainingToQualify > 1 ? 's' : ''} restant
                    {remainingToQualify > 1 ? 's' : ''} pour atteindre le seuil de{' '}
                    <strong>{threshold}</strong> et débloquer les privilèges VFP (stationnement
                    gratuit, réductions exclusives).
                  </p>
                </div>
              </div>

              {vfpStatus?.revokedAt && !vfpStatus.isVfp && (
                <div className="flex items-center gap-1.5 text-amber-700 dark:text-amber-400 text-[11px] font-medium pt-0.5">
                  <AlertTriangle className="size-3.5 shrink-0" />
                  <span>
                    Statut VFP révoqué le {formatDate(vfpStatus.revokedAt)} (inactivité sur les 15
                    derniers jours).
                  </span>
                </div>
              )}
            </div>
          )}

          {onOpenBenefitsModal && (
            <div className="pt-2 border-t border-border/30 flex justify-end">
              <Button
                variant="outline"
                size="sm"
                className="w-full sm:w-auto text-xs gap-1.5 cursor-pointer text-amber-800 dark:text-amber-300 border-amber-500/30 hover:bg-amber-500/10"
                onClick={() => onOpenBenefitsModal(revocationForecast)}
              >
                <Sparkles className="size-3.5 text-amber-600 dark:text-amber-400" />
                <span>Voir le détail des privilèges VFP</span>
                <ArrowRight className="size-3.5 ml-auto sm:ml-0" />
              </Button>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
