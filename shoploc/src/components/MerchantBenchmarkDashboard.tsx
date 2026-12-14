import * as React from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, XAxis, YAxis } from 'recharts';
import { getStoreBenchmark } from '@/lib/api/observability';
import { clearClientApiCache } from '@/lib/api/core';
import { toast } from '@/lib/toast';
import { calculatePointsEuroEquivalent } from '@/lib/validation/loyalty';
import type { BenchmarkPeriod, StoreBenchmarkResponse } from '@/types/observability';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
} from '@/components/ui/select';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart';
import {
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Coins,
  Euro,
  Gift,
  Globe,
  Layers,
  Lock,
  Minus,
  Percent,
  RefreshCw,
  ShieldCheck,
  Store,
  TrendingUp,
} from 'lucide-react';

const OWN_CATEGORY_VALUE = '__OWN__';
const ALL_STORES_VALUE = 'ALL';

interface MerchantBenchmarkDashboardProps {
  storeUid: string;
  storeName: string;
  storeCategory?: string;
  isRevoked?: boolean;
}

const PERIOD_OPTIONS: Array<{ value: BenchmarkPeriod; label: string }> = [
  { value: '30d', label: '30 jours' },
  { value: '90d', label: '3 mois' },
  { value: '180d', label: '6 mois' },
  { value: '365d', label: '1 an' },
];

const CHANNEL_LABELS: Record<string, string> = {
  PHYSICAL: 'Boutique physique',
  CLICK_AND_COLLECT: 'Click & Collect',
};

const TREND_CHART_CONFIG: ChartConfig = {
  storePoints: {
    label: 'Mon commerce',
    color: '#10b981',
  },
  sectorAvg: {
    label: 'Moyenne du secteur',
    color: '#6366f1',
  },
};

const CHANNEL_CHART_CONFIG: ChartConfig = {
  storePointsEarned: {
    label: 'Distribués (Mon commerce)',
    color: '#10b981',
  },
  sectorAvgPointsEarned: {
    label: 'Distribués (Moy. secteur)',
    color: '#6ee7b7',
  },
  storePointsRedeemed: {
    label: 'Utilisés (Mon commerce)',
    color: '#6366f1',
  },
  sectorAvgPointsRedeemed: {
    label: 'Utilisés (Moy. secteur)',
    color: '#a5b4fc',
  },
};

function formatNumber(value: number, maxDecimals = 1): string {
  return value.toLocaleString('fr-FR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  });
}

function formatCurrency(value: number): string {
  return value.toLocaleString('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function DeltaBadge({ value, unit = '%' }: { value: number | null | undefined; unit?: string }) {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return (
      <Badge variant="outline" className="text-[11px] font-medium text-muted-foreground gap-1">
        <Minus className="size-3" />
        <span>N/A</span>
      </Badge>
    );
  }
  const isPositive = value > 0;
  const isNeutral = value === 0;
  const colorClass = isNeutral
    ? 'border-border text-muted-foreground bg-muted/40'
    : isPositive
      ? 'border-emerald-500/30 text-emerald-700 dark:text-emerald-400 bg-emerald-500/10'
      : 'border-amber-500/30 text-amber-700 dark:text-amber-400 bg-amber-500/10';

  return (
    <Badge variant="outline" className={`text-[11px] font-semibold gap-0.5 ${colorClass}`}>
      {isNeutral ? (
        <Minus className="size-3" />
      ) : isPositive ? (
        <ArrowUpRight className="size-3" />
      ) : (
        <ArrowDownRight className="size-3" />
      )}
      <span>
        {isPositive ? '+' : ''}
        {formatNumber(value)}
        {unit}
      </span>
    </Badge>
  );
}

export function MerchantBenchmarkDashboard({
  storeUid,
  storeName,
  storeCategory,
  isRevoked = false,
}: MerchantBenchmarkDashboardProps) {
  const [period, setPeriod] = React.useState<BenchmarkPeriod>('90d');
  const [comparisonSelection, setComparisonSelection] = React.useState<string>(OWN_CATEGORY_VALUE);
  const [availableCategories, setAvailableCategories] = React.useState<string[]>([]);
  const [metricFocus, setMetricFocus] = React.useState<'earned' | 'redeemed'>('earned');
  const [data, setData] = React.useState<StoreBenchmarkResponse | null>(null);
  const [isLoading, setIsLoading] = React.useState<boolean>(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadBenchmark = React.useCallback(
    async (selectedPeriod: BenchmarkPeriod, selectedComparison: string, bypassCache = false) => {
      setIsLoading(true);
      setError(null);
      try {
        if (bypassCache) {
          clearClientApiCache();
        }
        const comparisonParam =
          selectedComparison === OWN_CATEGORY_VALUE ? undefined : selectedComparison;
        const response = await getStoreBenchmark(storeUid, selectedPeriod, comparisonParam);
        setData(response);
        if (response.availableCategories && response.availableCategories.length > 0) {
          setAvailableCategories(response.availableCategories);
        }
      } catch (err: unknown) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Une erreur est survenue lors du chargement du benchmark.';
        setError(msg);
        toast.error(msg, {
          id: `merchant-benchmark-error-${storeUid}`,
          action: {
            label: 'Réessayer',
            onClick: () => void loadBenchmark(selectedPeriod, selectedComparison, true),
          },
        });
      } finally {
        setIsLoading(false);
      }
    },
    [storeUid]
  );

  React.useEffect(() => {
    void loadBenchmark(period, comparisonSelection);
  }, [loadBenchmark, period, comparisonSelection]);

  const ownCategory = data?.category ?? storeCategory ?? 'Ma typologie';

  const otherCategories = React.useMemo(
    () =>
      availableCategories.filter(
        (cat) => cat.trim().toLowerCase() !== ownCategory.trim().toLowerCase()
      ),
    [availableCategories, ownCategory]
  );

  const effectiveScope = React.useMemo(() => {
    if (data?.comparisonScope) return data.comparisonScope;
    if (comparisonSelection === ALL_STORES_VALUE) return 'ALL';
    if (comparisonSelection === OWN_CATEGORY_VALUE) return 'OWN_CATEGORY';
    return 'OTHER_CATEGORY';
  }, [data?.comparisonScope, comparisonSelection]);

  const effectiveComparisonLabel = React.useMemo(() => {
    if (effectiveScope === 'ALL') return 'Ensemble des commerces';
    if (effectiveScope === 'OTHER_CATEGORY') {
      return data?.comparisonCategory ?? comparisonSelection;
    }
    return ownCategory;
  }, [effectiveScope, data?.comparisonCategory, comparisonSelection, ownCategory]);

  const selectedTriggerLabel = React.useMemo(() => {
    if (comparisonSelection === ALL_STORES_VALUE) return 'Ensemble des commerces';
    if (comparisonSelection === OWN_CATEGORY_VALUE) return `Ma typologie (${ownCategory})`;
    return comparisonSelection;
  }, [comparisonSelection, ownCategory]);

  const referenceShortLabel =
    effectiveScope === 'ALL'
      ? 'Moy. réseau'
      : effectiveScope === 'OTHER_CATEGORY'
        ? `Moy. ${effectiveComparisonLabel}`
        : 'Moy. secteur';

  const referenceLongLabel =
    effectiveScope === 'ALL'
      ? 'Moyenne du réseau'
      : effectiveScope === 'OTHER_CATEGORY'
        ? `Moyenne (${effectiveComparisonLabel})`
        : 'Moyenne du secteur';

  const trendChartConfig = React.useMemo<ChartConfig>(
    () => ({
      ...TREND_CHART_CONFIG,
      sectorAvg: {
        label: referenceLongLabel,
        color: '#6366f1',
      },
    }),
    [referenceLongLabel]
  );

  const channelChartConfig = React.useMemo<ChartConfig>(
    () => ({
      ...CHANNEL_CHART_CONFIG,
      sectorAvgPointsEarned: {
        label: `Distribués (${referenceShortLabel})`,
        color: '#6ee7b7',
      },
      sectorAvgPointsRedeemed: {
        label: `Utilisés (${referenceShortLabel})`,
        color: '#a5b4fc',
      },
    }),
    [referenceShortLabel]
  );

  const trendSeries = React.useMemo(() => {
    if (!data?.timeSeries) return [];
    return data.timeSeries.map((pt) => ({
      label: pt.label,
      storePoints: metricFocus === 'earned' ? pt.storePointsEarned : pt.storePointsRedeemed,
      sectorAvg: metricFocus === 'earned' ? pt.sectorAvgPointsEarned : pt.sectorAvgPointsRedeemed,
    }));
  }, [data?.timeSeries, metricFocus]);

  const channelSeries = React.useMemo(() => {
    if (!data?.channelBreakdown) return [];
    return data.channelBreakdown.map((item) => ({
      channel: CHANNEL_LABELS[item.channel] ?? item.channel,
      storePointsEarned: item.storePointsEarned,
      sectorAvgPointsEarned: item.sectorAvgPointsEarned,
      storePointsRedeemed: item.storePointsRedeemed,
      sectorAvgPointsRedeemed: item.sectorAvgPointsRedeemed,
    }));
  }, [data?.channelBreakdown]);

  const loyaltyRate = React.useMemo(
    () => ({
      euroAmount: data?.loyaltyRate?.euroAmount ?? 1,
      pointsReward: data?.loyaltyRate?.pointsReward ?? 1,
    }),
    [data?.loyaltyRate]
  );

  const storeEarnedEuroValue = React.useMemo(() => {
    if (!data?.storeMetrics) return 0;
    if (typeof data.storeMetrics.pointsEarnedEuroValue === 'number') {
      return data.storeMetrics.pointsEarnedEuroValue;
    }
    return calculatePointsEuroEquivalent(
      loyaltyRate.euroAmount,
      loyaltyRate.pointsReward,
      data.storeMetrics.pointsEarned
    );
  }, [data?.storeMetrics, loyaltyRate]);

  const storeRedeemedEuroValue = React.useMemo(() => {
    if (!data?.storeMetrics) return 0;
    if (typeof data.storeMetrics.pointsRedeemedEuroValue === 'number') {
      return data.storeMetrics.pointsRedeemedEuroValue;
    }
    return calculatePointsEuroEquivalent(
      loyaltyRate.euroAmount,
      loyaltyRate.pointsReward,
      data.storeMetrics.pointsRedeemed
    );
  }, [data?.storeMetrics, loyaltyRate]);

  return (
    <div className="space-y-6">
      {/* Header, Comparison Dimension & Period Controls */}
      <Card className="border-border/80 bg-card shadow-xs">
        <CardHeader className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="text-base sm:text-lg font-bold flex items-center gap-2">
                  <BarChart3 className="size-5 text-primary" />
                  <span>Benchmark sectoriel anonymisé</span>
                </CardTitle>
                <Badge variant="secondary" className="text-xs font-medium">
                  {ownCategory}
                </Badge>
                {effectiveScope !== 'OWN_CATEGORY' && (
                  <Badge
                    variant="outline"
                    className="text-xs gap-1 border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-400"
                  >
                    {effectiveScope === 'ALL' ? (
                      <Globe className="size-3.5" />
                    ) : (
                      <Layers className="size-3.5" />
                    )}
                    <span>vs {effectiveComparisonLabel}</span>
                  </Badge>
                )}
                {data?.available && (
                  <Badge
                    variant="outline"
                    className="text-xs gap-1 border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                  >
                    <ShieldCheck className="size-3.5" />
                    <span>{data.sectorStoreCount} commerces actifs anonymisés</span>
                  </Badge>
                )}
              </div>
              <CardDescription className="text-xs sm:text-sm">
                Comparez la distribution et l&apos;utilisation de points fidélité de{' '}
                <span className="font-medium text-foreground">{storeName}</span>{' '}
                {effectiveScope === 'ALL' ? (
                  <>à la moyenne de l&apos;ensemble des commerces actifs du réseau.</>
                ) : effectiveScope === 'OTHER_CATEGORY' ? (
                  <>
                    à la moyenne anonymisée de la typologie{' '}
                    <span className="font-medium text-foreground">{effectiveComparisonLabel}</span>.
                  </>
                ) : (
                  <>à la moyenne sectorielle de votre catégorie.</>
                )}
              </CardDescription>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label="Sélection de la période d'analyse"
                className="inline-flex items-center gap-1 p-1 rounded-xl bg-muted/60 border border-border/80"
              >
                {PERIOD_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setPeriod(opt.value)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                      period === opt.value
                        ? 'bg-background text-foreground font-semibold shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isLoading}
                onClick={() => void loadBenchmark(period, comparisonSelection, true)}
                className="h-8 text-xs gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`size-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                <span>Actualiser</span>
              </Button>
            </div>
          </div>

          {/* Comparison Dimension Selector */}
          <div className="pt-3 border-t border-border/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Layers className="size-4 text-primary shrink-0" />
              <span className="font-medium text-foreground">Point de comparaison :</span>
              <span className="hidden md:inline">
                Comparez votre commerce à votre typologie, à une autre typologie ou à tout le
                réseau.
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Select
                value={comparisonSelection}
                onValueChange={(value) => {
                  if (value) {
                    setComparisonSelection(value);
                  }
                }}
              >
                <SelectTrigger
                  aria-label="Sélectionner le point de comparaison"
                  className="h-9 min-w-[230px] sm:min-w-[260px] bg-background text-xs font-medium"
                >
                  <span className="flex items-center gap-2 truncate text-left flex-1">
                    {comparisonSelection === ALL_STORES_VALUE ? (
                      <Globe className="size-3.5 text-primary shrink-0" />
                    ) : (
                      <Store className="size-3.5 text-primary shrink-0" />
                    )}
                    <span className="truncate">{selectedTriggerLabel}</span>
                  </span>
                </SelectTrigger>
                <SelectContent
                  side="bottom"
                  align="end"
                  alignItemWithTrigger={false}
                  sideOffset={6}
                  className="min-w-[260px] max-h-80"
                >
                  <SelectGroup>
                    <SelectLabel>Références principales</SelectLabel>
                    <SelectItem value={OWN_CATEGORY_VALUE}>
                      <Store className="size-3.5 text-primary shrink-0" />
                      <span>Ma typologie ({ownCategory})</span>
                    </SelectItem>
                    <SelectItem value={ALL_STORES_VALUE}>
                      <Globe className="size-3.5 text-primary shrink-0" />
                      <span>Ensemble des commerces</span>
                    </SelectItem>
                  </SelectGroup>

                  {otherCategories.length > 0 && (
                    <>
                      <SelectSeparator />
                      <SelectGroup>
                        <SelectLabel>Autres typologies de commerces</SelectLabel>
                        {otherCategories.map((cat) => (
                          <SelectItem key={cat} value={cat}>
                            <span>{cat}</span>
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </>
                  )}
                </SelectContent>
              </Select>

              {comparisonSelection !== OWN_CATEGORY_VALUE && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setComparisonSelection(OWN_CATEGORY_VALUE)}
                  className="h-9 px-2.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  Réinitialiser
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
      </Card>

      {isRevoked && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2">
          <AlertCircle className="size-4 shrink-0" />
          <span>
            Ce commerce est révoqué : les données affichées sont en lecture seule et ne sont plus
            comptabilisées dans les moyennes sectorielles actives.
          </span>
        </div>
      )}

      {/* Loading State */}
      {isLoading && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((idx) => (
              <Skeleton key={idx} className="h-32 w-full rounded-xl" />
            ))}
          </div>
          <Skeleton className="h-36 w-full rounded-xl" />
          <Skeleton className="h-80 w-full rounded-xl" />
        </div>
      )}

      {/* Error State */}
      {!isLoading && error && (
        <Card className="border-destructive/30 bg-destructive/5">
          <CardContent className="p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="size-5 text-destructive shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-destructive">
                  Impossible de charger le benchmark
                </h3>
                <p className="text-xs text-muted-foreground">{error}</p>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void loadBenchmark(period, comparisonSelection, true)}
              className="cursor-pointer"
            >
              Réessayer
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Privacy / Solo-Category Disabled State (CA3) */}
      {!isLoading && !error && data && !data.available && (
        <Card className="border-border/80 bg-card shadow-xs">
          <CardContent className="p-8 text-center max-w-xl mx-auto space-y-4">
            <div className="size-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto">
              <Lock className="size-6" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-base font-bold text-foreground">
                Benchmark automatiquement désactivé pour ce périmètre
              </h3>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                {effectiveScope === 'ALL' ? (
                  <>
                    Le réseau ShopLoc ne compte actuellement que{' '}
                    <span className="font-semibold text-foreground">
                      {data.sectorStoreCount} établissement actif
                    </span>
                    .
                  </>
                ) : (
                  <>
                    La catégorie{' '}
                    <span className="font-semibold text-foreground">
                      {effectiveComparisonLabel}
                    </span>{' '}
                    ne compte actuellement que{' '}
                    <span className="font-semibold text-foreground">
                      {data.sectorStoreCount} établissement actif
                    </span>{' '}
                    dans le réseau ShopLoc.
                  </>
                )}{' '}
                Afin de garantir une anonymisation stricte et d&apos;empêcher toute identification
                de données individuelles, le benchmark comparatif nécessite au moins deux commerces
                actifs dans le périmètre sélectionné.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <Badge variant="outline" className="text-xs gap-1.5 py-1 px-3">
                <ShieldCheck className="size-3.5 text-primary" />
                <span>Protection de la confidentialité active (RGPD)</span>
              </Badge>
              {effectiveScope !== 'ALL' && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setComparisonSelection(ALL_STORES_VALUE)}
                  className="h-8 text-xs gap-1.5 cursor-pointer"
                >
                  <Globe className="size-3.5" />
                  <span>Comparer avec l&apos;ensemble des commerces</span>
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Active Benchmark Content */}
      {!isLoading &&
        !error &&
        data &&
        data.available &&
        data.storeMetrics &&
        data.sectorAverage && (
          <>
            {/* KPI Summary Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Card className="border-border/80 bg-card shadow-xs">
                <CardHeader className="p-4 pb-2 flex flex-row items-center justify-between space-y-0">
                  <span className="text-xs font-medium text-muted-foreground">
                    Points distribués
                  </span>
                  <Coins className="size-4 text-emerald-600 dark:text-emerald-400" />
                </CardHeader>
                <CardContent className="p-4 pt-0 space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-2xl font-bold tracking-tight">
                      {formatNumber(data.storeMetrics.pointsEarned)}
                      <span className="text-xs font-normal text-muted-foreground ml-1">pts</span>
                    </span>
                    <DeltaBadge value={data.comparison?.pointsEarnedDeltaPercent} />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {referenceShortLabel} :{' '}
                    <span className="font-semibold text-foreground">
                      {formatNumber(data.sectorAverage.pointsEarned)} pts
                    </span>
                  </p>
                </CardContent>
              </Card>

              <Card className="border-border/80 bg-card shadow-xs">
                <CardHeader className="p-4 pb-2 flex flex-row items-center justify-between space-y-0">
                  <span className="text-xs font-medium text-muted-foreground">Points utilisés</span>
                  <Gift className="size-4 text-indigo-600 dark:text-indigo-400" />
                </CardHeader>
                <CardContent className="p-4 pt-0 space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-2xl font-bold tracking-tight">
                      {formatNumber(data.storeMetrics.pointsRedeemed)}
                      <span className="text-xs font-normal text-muted-foreground ml-1">pts</span>
                    </span>
                    <DeltaBadge value={data.comparison?.pointsRedeemedDeltaPercent} />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {referenceShortLabel} :{' '}
                    <span className="font-semibold text-foreground">
                      {formatNumber(data.sectorAverage.pointsRedeemed)} pts
                    </span>
                  </p>
                </CardContent>
              </Card>

              <Card className="border-border/80 bg-card shadow-xs">
                <CardHeader className="p-4 pb-2 flex flex-row items-center justify-between space-y-0">
                  <span className="text-xs font-medium text-muted-foreground">
                    Taux d&apos;utilisation
                  </span>
                  <Percent className="size-4 text-primary" />
                </CardHeader>
                <CardContent className="p-4 pt-0 space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-2xl font-bold tracking-tight">
                      {formatNumber(data.storeMetrics.redemptionRatePercent)} %
                    </span>
                    <DeltaBadge value={data.comparison?.redemptionRateDeltaPoints} unit=" pt" />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {referenceShortLabel} :{' '}
                    <span className="font-semibold text-foreground">
                      {formatNumber(data.sectorAverage.redemptionRatePercent)} %
                    </span>
                  </p>
                </CardContent>
              </Card>

              <Card className="border-border/80 bg-card shadow-xs">
                <CardHeader className="p-4 pb-2 flex flex-row items-center justify-between space-y-0">
                  <span className="text-xs font-medium text-muted-foreground">
                    Opérations fidélité
                  </span>
                  <TrendingUp className="size-4 text-primary" />
                </CardHeader>
                <CardContent className="p-4 pt-0 space-y-2">
                  <div className="text-2xl font-bold tracking-tight">
                    {formatNumber(
                      data.storeMetrics.earnTransactionCount +
                        data.storeMetrics.redeemTransactionCount,
                      0
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {data.storeMetrics.earnTransactionCount} crédits &bull;{' '}
                    {data.storeMetrics.redeemTransactionCount} cadeaux (moy.{' '}
                    {formatNumber(
                      data.sectorAverage.earnTransactionCount +
                        data.sectorAverage.redeemTransactionCount
                    )}
                    )
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* Store-Specific Euro Value Indicator */}
            <Card className="border-border/80 bg-card shadow-xs">
              <CardHeader className="p-4 sm:p-5 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <CardTitle className="text-sm sm:text-base font-semibold flex items-center gap-2">
                    <Euro className="size-4 text-primary" />
                    <span>Valeur en euros des points du commerce</span>
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Équivalent monétaire des points distribués et consommés dans{' '}
                    <span className="font-medium text-foreground">{storeName}</span>, calculé selon
                    votre barème de fidélité.
                  </CardDescription>
                </div>
                <Badge
                  variant="secondary"
                  className="text-xs font-medium w-fit shrink-0 gap-1.5 py-1 px-2.5"
                >
                  <span>
                    Barème du commerce : {formatCurrency(loyaltyRate.euroAmount)} ={' '}
                    {formatNumber(loyaltyRate.pointsReward)}{' '}
                    {loyaltyRate.pointsReward > 1 ? 'pts' : 'pt'}
                  </span>
                </Badge>
              </CardHeader>
              <CardContent className="p-4 sm:p-5 pt-0">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-muted-foreground">
                        Points distribués (valeur en €)
                      </span>
                      <Coins className="size-4 text-emerald-600 dark:text-emerald-400" />
                    </div>
                    <div className="text-2xl font-bold tracking-tight text-emerald-700 dark:text-emerald-400">
                      {formatCurrency(storeEarnedEuroValue)}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Équivalent de{' '}
                      <span className="font-semibold text-foreground">
                        {formatNumber(data.storeMetrics.pointsEarned)} pts
                      </span>{' '}
                      distribués sur la période
                    </p>
                  </div>

                  <div className="rounded-xl border border-indigo-500/20 bg-indigo-500/5 p-4 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-muted-foreground">
                        Points consommés (valeur en €)
                      </span>
                      <Gift className="size-4 text-indigo-600 dark:text-indigo-400" />
                    </div>
                    <div className="text-2xl font-bold tracking-tight text-indigo-700 dark:text-indigo-400">
                      {formatCurrency(storeRedeemedEuroValue)}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Équivalent de{' '}
                      <span className="font-semibold text-foreground">
                        {formatNumber(data.storeMetrics.pointsRedeemed)} pts
                      </span>{' '}
                      consommés sur la période
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Comparative Time Series Chart */}
            <Card className="border-border/80 bg-card shadow-xs">
              <CardHeader className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <CardTitle className="text-sm sm:text-base font-semibold">
                    Évolution comparative sur la période
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Du {data.from} au {data.to} &bull; Mon commerce vs Moyenne anonymisée (
                    {effectiveComparisonLabel})
                  </CardDescription>
                </div>
                <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-muted/60 border border-border/80 w-fit">
                  <button
                    type="button"
                    onClick={() => setMetricFocus('earned')}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition-all cursor-pointer ${
                      metricFocus === 'earned'
                        ? 'bg-background text-foreground font-semibold shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    Points distribués
                  </button>
                  <button
                    type="button"
                    onClick={() => setMetricFocus('redeemed')}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition-all cursor-pointer ${
                      metricFocus === 'redeemed'
                        ? 'bg-background text-foreground font-semibold shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    Points utilisés
                  </button>
                </div>
              </CardHeader>
              <CardContent className="p-4 sm:p-5 pt-0">
                <ChartContainer config={trendChartConfig} className="h-72 sm:h-80">
                  <AreaChart data={trendSeries} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="fillStorePoints" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                      </linearGradient>
                      <linearGradient id="fillSectorAvg" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#6366f1" stopOpacity={0.22} />
                        <stop offset="95%" stopColor="#6366f1" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} />
                    <YAxis tickLine={false} axisLine={false} width={48} />
                    <ChartTooltip content={<ChartTooltipContent valueSuffix=" pts" />} />
                    <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                    <Area
                      type="monotone"
                      dataKey="storePoints"
                      name="Mon commerce"
                      stroke="#10b981"
                      strokeWidth={2.2}
                      fill="url(#fillStorePoints)"
                    />
                    <Area
                      type="monotone"
                      dataKey="sectorAvg"
                      name={referenceLongLabel}
                      stroke="#6366f1"
                      strokeWidth={2}
                      strokeDasharray="4 4"
                      fill="url(#fillSectorAvg)"
                    />
                  </AreaChart>
                </ChartContainer>
              </CardContent>
            </Card>

            {/* Grouped Bar Chart by Channel */}
            <Card className="border-border/80 bg-card shadow-xs">
              <CardHeader className="p-4 sm:p-5">
                <CardTitle className="text-sm sm:text-base font-semibold">
                  Répartition par canal (Physique vs Click &amp; Collect)
                </CardTitle>
                <CardDescription className="text-xs">
                  Points distribués et utilisés par canal de vente comparés à la moyenne des{' '}
                  {data.sectorStoreCount} commerces actifs (
                  {effectiveScope === 'ALL' ? 'ensemble du réseau' : effectiveComparisonLabel}).
                </CardDescription>
              </CardHeader>
              <CardContent className="p-4 sm:p-5 pt-0">
                <ChartContainer config={channelChartConfig} className="h-72">
                  <BarChart
                    data={channelSeries}
                    margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="channel" tickLine={false} axisLine={false} tickMargin={8} />
                    <YAxis tickLine={false} axisLine={false} width={48} />
                    <ChartTooltip content={<ChartTooltipContent valueSuffix=" pts" />} />
                    <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                    <Bar
                      dataKey="storePointsEarned"
                      name="Distribués (Mon commerce)"
                      fill="#10b981"
                      radius={[6, 6, 0, 0]}
                    />
                    <Bar
                      dataKey="sectorAvgPointsEarned"
                      name={`Distribués (${referenceShortLabel})`}
                      fill="#6ee7b7"
                      radius={[6, 6, 0, 0]}
                    />
                    <Bar
                      dataKey="storePointsRedeemed"
                      name="Utilisés (Mon commerce)"
                      fill="#6366f1"
                      radius={[6, 6, 0, 0]}
                    />
                    <Bar
                      dataKey="sectorAvgPointsRedeemed"
                      name={`Utilisés (${referenceShortLabel})`}
                      fill="#a5b4fc"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ChartContainer>
              </CardContent>
            </Card>

            {/* Privacy Guarantee Footer */}
            <div className="rounded-xl border border-border/70 bg-muted/30 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-muted-foreground">
              <span className="flex items-center gap-2">
                <ShieldCheck className="size-4 text-primary shrink-0" />
                <span>
                  Données strictement anonymisées : aucune donnée individuelle de confrère ni donnée
                  personnelle client n&apos;est exposée.
                </span>
              </span>
              {data.lastSyncedAt && (
                <span className="shrink-0 text-[11px]">
                  Dernière sync. : {new Date(data.lastSyncedAt).toLocaleString('fr-FR')}
                </span>
              )}
            </div>
          </>
        )}
    </div>
  );
}
