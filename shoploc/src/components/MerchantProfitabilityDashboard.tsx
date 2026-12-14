import * as React from 'react';
import { Area, AreaChart, CartesianGrid, Legend, XAxis, YAxis } from 'recharts';
import { getStoreProfitability } from '@/lib/api/observability';
import { toast } from '@/lib/toast';
import type {
  ProfitabilityDailyPoint,
  ProfitabilityPeriod,
  StoreProfitabilityResponse,
} from '@/types/observability';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart';
import {
  AlertCircle,
  Award,
  Calendar,
  Coins,
  Euro,
  Gift,
  HardDrive,
  Percent,
  RefreshCw,
  Trash2,
  TrendingUp,
} from 'lucide-react';

interface MerchantProfitabilityDashboardProps {
  storeUid: string;
  storeName: string;
}

type InputGranularity = 'week' | 'month';
type DisplayGranularity = 'day' | 'week' | 'month' | 'quarter';

interface LocalGlobalRevenueConfig {
  inputMode: InputGranularity;
  weeklyGlobalEur: Record<string, number>;
  monthlyGlobalEur: Record<string, number>;
  monthlyWeeklyGlobalEur: Record<string, Record<string, number>>;
}

const PERIOD_OPTIONS: Array<{ value: ProfitabilityPeriod; label: string }> = [
  { value: 'month', label: '30 jours' },
  { value: 'quarter', label: '3 mois' },
  { value: '180d', label: '6 mois' },
  { value: 'year', label: '1 an' },
];

const DISPLAY_GRANULARITY_LABELS: Record<DisplayGranularity, string> = {
  day: 'Par jour',
  week: 'Par semaine',
  month: 'Mois par mois',
  quarter: 'Par trimestre',
};

const REVENUE_CHART_CONFIG = {
  clickAndCollectRevenueEur: {
    label: 'Click & Collect (ShopLoc)',
    color: '#10b981',
  },
  physicalRevenueEur: {
    label: 'Magasin Fidélité (ShopLoc)',
    color: '#6366f1',
  },
  offProgramRevenueEur: {
    label: 'Hors programme (local)',
    color: '#f59e0b',
  },
  globalRevenueEur: {
    label: 'CA Global',
    color: '#38bdf8',
  },
} satisfies ChartConfig;

const POINTS_CHART_CONFIG = {
  pointsEarned: {
    label: 'Points distribués (EARN)',
    color: '#10b981',
  },
  pointsRedeemed: {
    label: 'Points consommés (REDEEM)',
    color: '#ec4899',
  },
} satisfies ChartConfig;

const MONTH_NAMES_FR = [
  'Janvier',
  'Février',
  'Mars',
  'Avril',
  'Mai',
  'Juin',
  'Juillet',
  'Août',
  'Septembre',
  'Octobre',
  'Novembre',
  'Décembre',
];

function getStorageKey(storeUid: string): string {
  return `shoploc.merchant.globalRevenue.v2.${storeUid}`;
}

function sanitizeNumberMap(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object') {
    return {};
  }
  const result: Record<string, number> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
      result[key] = Math.round(val * 100) / 100;
    }
  }
  return result;
}

function loadLocalRevenueConfig(storeUid: string): LocalGlobalRevenueConfig {
  const fallback: LocalGlobalRevenueConfig = {
    inputMode: 'week',
    weeklyGlobalEur: {},
    monthlyGlobalEur: {},
    monthlyWeeklyGlobalEur: {},
  };
  if (typeof window === 'undefined') {
    return fallback;
  }
  try {
    const raw = window.localStorage.getItem(getStorageKey(storeUid));
    if (!raw) {
      return fallback;
    }
    const parsed = JSON.parse(raw) as Partial<LocalGlobalRevenueConfig>;
    const sanitizedMonthlyWeekly: Record<string, Record<string, number>> = {};
    if (parsed.monthlyWeeklyGlobalEur && typeof parsed.monthlyWeeklyGlobalEur === 'object') {
      for (const [mo, wkMap] of Object.entries(parsed.monthlyWeeklyGlobalEur)) {
        const clean = sanitizeNumberMap(wkMap);
        if (Object.keys(clean).length > 0) {
          sanitizedMonthlyWeekly[mo] = clean;
        }
      }
    }
    return {
      inputMode: parsed.inputMode === 'month' ? 'month' : 'week',
      weeklyGlobalEur: sanitizeNumberMap(parsed.weeklyGlobalEur),
      monthlyGlobalEur: sanitizeNumberMap(parsed.monthlyGlobalEur),
      monthlyWeeklyGlobalEur: sanitizedMonthlyWeekly,
    };
  } catch {
    return fallback;
  }
}

function saveLocalRevenueConfig(storeUid: string, config: LocalGlobalRevenueConfig): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(getStorageKey(storeUid), JSON.stringify(config));
  } catch {
    // ignore quota errors
  }
}

function parseIsoDateUtc(isoDate: string): Date {
  const [y, m, d] = isoDate.split('-').map((n) => Number.parseInt(n, 10));
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
}

function toIsoDateUtc(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function getWeekMondayIso(isoDate: string): string {
  const date = parseIsoDateUtc(isoDate);
  const day = date.getUTCDay(); // 0 = Sun, 1 = Mon ... 6 = Sat
  const diff = day === 0 ? -6 : 1 - day;
  date.setUTCDate(date.getUTCDate() + diff);
  return toIsoDateUtc(date);
}

function getLastNWeeks(referenceIsoDate: string, count: number): string[] {
  const currentMonday = parseIsoDateUtc(getWeekMondayIso(referenceIsoDate));
  const weeks: string[] = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const d = new Date(currentMonday);
    d.setUTCDate(d.getUTCDate() - i * 7);
    weeks.push(toIsoDateUtc(d));
  }
  return weeks;
}

function getLastNMonths(referenceIsoDate: string, count: number): string[] {
  const ref = parseIsoDateUtc(referenceIsoDate);
  const months: string[] = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(ref.getUTCFullYear(), ref.getUTCMonth() - i, 1));
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    months.push(`${y}-${m}`);
  }
  return months;
}

function getWeeksInMonth(yearMonth: string): string[] {
  const [y, m] = yearMonth.split('-').map((n) => Number.parseInt(n, 10));
  const firstDay = new Date(Date.UTC(y, (m || 1) - 1, 1));
  const lastDay = new Date(Date.UTC(y, m || 1, 0));
  const firstMonday = parseIsoDateUtc(getWeekMondayIso(toIsoDateUtc(firstDay)));
  const lastMonday = parseIsoDateUtc(getWeekMondayIso(toIsoDateUtc(lastDay)));
  const weeks: string[] = [];
  for (
    const cursor = new Date(firstMonday);
    cursor <= lastMonday;
    cursor.setUTCDate(cursor.getUTCDate() + 7)
  ) {
    weeks.push(toIsoDateUtc(cursor));
  }
  return weeks;
}

function formatMonthLabel(yearMonth: string): string {
  const [y, m] = yearMonth.split('-').map((n) => Number.parseInt(n, 10));
  const name = MONTH_NAMES_FR[(m || 1) - 1] ?? yearMonth;
  return `${name} ${y}`;
}

function formatShortMonthLabel(yearMonth: string): string {
  const [y, m] = yearMonth.split('-').map((n) => Number.parseInt(n, 10));
  const name = (MONTH_NAMES_FR[(m || 1) - 1] ?? yearMonth).slice(0, 4);
  return `${name} ${String(y).slice(-2)}`;
}

function formatEur(value: number): string {
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function formatShortDate(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) {
    return isoDate;
  }
  return `${parts[2]}/${parts[1]}`;
}

function formatFullDate(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) {
    return isoDate;
  }
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function getQuarterKey(isoDate: string): string {
  const [y, m] = isoDate.split('-').map((n) => Number.parseInt(n, 10));
  const q = Math.floor(((m || 1) - 1) / 3) + 1;
  return `${y}-Q${q}`;
}

function formatQuarterLabel(quarterKey: string): string {
  const [y, q] = quarterKey.split('-Q');
  return `T${q} ${y}`;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

interface ChartSeriesRow {
  bucketKey: string;
  label: string;
  clickAndCollectRevenueEur: number;
  physicalRevenueEur: number;
  shopLocRevenueEur: number;
  offProgramRevenueEur: number;
  globalRevenueEur: number;
  pointsEarned: number;
  pointsRedeemed: number;
}

export function MerchantProfitabilityDashboard({
  storeUid,
  storeName,
}: MerchantProfitabilityDashboardProps) {
  const [period, setPeriod] = React.useState<ProfitabilityPeriod>('month');
  const [displayGranularity, setDisplayGranularity] = React.useState<DisplayGranularity>('day');
  const [data, setData] = React.useState<StoreProfitabilityResponse | null>(null);
  const [loading, setLoading] = React.useState<boolean>(true);
  const [error, setError] = React.useState<string | null>(null);

  // Local-only global CA inputs (stored exclusively in browser localStorage)
  const [localConfig, setLocalConfig] = React.useState<LocalGlobalRevenueConfig>(() =>
    loadLocalRevenueConfig(storeUid)
  );
  const [selectedMonthForWeeks, setSelectedMonthForWeeks] = React.useState<string | null>(null);

  React.useEffect(() => {
    setLocalConfig(loadLocalRevenueConfig(storeUid));
  }, [storeUid]);

  const updateLocalConfig = React.useCallback(
    (updater: (prev: LocalGlobalRevenueConfig) => LocalGlobalRevenueConfig) => {
      setLocalConfig((prev) => {
        const next = updater(prev);
        saveLocalRevenueConfig(storeUid, next);
        return next;
      });
    },
    [storeUid]
  );

  const fetchProfitability = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await getStoreProfitability(storeUid, period);
      setData(response);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Impossible de charger le tableau de bord de rentabilité.';
      setError(msg);
      toast.error(msg, {
        id: `merchant-profitability-error-${storeUid}`,
        action: { label: 'Réessayer', onClick: () => void fetchProfitability() },
      });
    } finally {
      setLoading(false);
    }
  }, [storeUid, period]);

  React.useEffect(() => {
    void fetchProfitability();
  }, [fetchProfitability]);

  const handlePeriodChange = (newPeriod: ProfitabilityPeriod) => {
    setPeriod(newPeriod);
    if (newPeriod === 'month') {
      setDisplayGranularity('day');
    } else {
      setDisplayGranularity('month');
    }
  };

  const handleGlobalInputChange = (mode: InputGranularity, key: string, rawValue: string) => {
    const trimmed = rawValue.trim();
    updateLocalConfig((prev) => {
      const targetMap =
        mode === 'week' ? { ...prev.weeklyGlobalEur } : { ...prev.monthlyGlobalEur };
      if (trimmed === '') {
        delete targetMap[key];
      } else {
        const parsed = Number.parseFloat(trimmed.replace(',', '.'));
        if (!Number.isFinite(parsed) || parsed < 0) {
          return prev;
        }
        targetMap[key] = round2(parsed);
      }
      return mode === 'week'
        ? { ...prev, weeklyGlobalEur: targetMap }
        : { ...prev, monthlyGlobalEur: targetMap };
    });
  };

  const handleMonthWeekInputChange = (monthKey: string, weekKey: string, rawValue: string) => {
    const trimmed = rawValue.trim();
    updateLocalConfig((prev) => {
      const nextAll = { ...prev.monthlyWeeklyGlobalEur };
      const nextMonthWeeks = { ...(nextAll[monthKey] ?? {}) };
      if (trimmed === '') {
        delete nextMonthWeeks[weekKey];
      } else {
        const parsed = Number.parseFloat(trimmed.replace(',', '.'));
        if (!Number.isFinite(parsed) || parsed < 0) {
          return prev;
        }
        nextMonthWeeks[weekKey] = round2(parsed);
      }
      if (Object.keys(nextMonthWeeks).length === 0) {
        delete nextAll[monthKey];
      } else {
        nextAll[monthKey] = nextMonthWeeks;
      }

      const nextMonthly = { ...prev.monthlyGlobalEur };
      if (Object.keys(nextMonthWeeks).length > 0) {
        delete nextMonthly[monthKey];
      }

      return { ...prev, monthlyGlobalEur: nextMonthly, monthlyWeeklyGlobalEur: nextAll };
    });
  };

  const handleClearLocalInputs = () => {
    updateLocalConfig((prev) => ({
      ...prev,
      weeklyGlobalEur: {},
      monthlyGlobalEur: {},
      monthlyWeeklyGlobalEur: {},
    }));
  };

  const referenceDate = data?.toDate ?? new Date().toISOString().slice(0, 10);

  const last4Weeks = React.useMemo(() => getLastNWeeks(referenceDate, 4), [referenceDate]);
  const last12Months = React.useMemo(() => getLastNMonths(referenceDate, 12), [referenceDate]);

  // Compute ShopLoc CA per week, per month, and per (month|week) from the fetched timeSeries
  const { shopLocByWeek, shopLocByMonth, shopLocByMonthWeek } = React.useMemo(() => {
    const byWeek: Record<string, number> = {};
    const byMonth: Record<string, number> = {};
    const byMonthWeek: Record<string, number> = {};
    if (data) {
      for (const pt of data.timeSeries) {
        const wk = getWeekMondayIso(pt.date);
        const mo = pt.date.slice(0, 7);
        const mwKey = `${mo}|${wk}`;
        byWeek[wk] = round2((byWeek[wk] ?? 0) + pt.totalRevenueEur);
        byMonth[mo] = round2((byMonth[mo] ?? 0) + pt.totalRevenueEur);
        byMonthWeek[mwKey] = round2((byMonthWeek[mwKey] ?? 0) + pt.totalRevenueEur);
      }
    }
    return { shopLocByWeek: byWeek, shopLocByMonth: byMonth, shopLocByMonthWeek: byMonthWeek };
  }, [data]);

  // Compute daily off-program CA = max(0, entered CA global - ShopLoc CA)
  const { dailyWithOffProgram, hasAnyGlobalOverride } = React.useMemo(() => {
    if (!data) {
      return {
        dailyWithOffProgram: [] as Array<
          ProfitabilityDailyPoint & { offProgramRevenueEur: number }
        >,
        hasAnyGlobalOverride: false,
      };
    }

    let anyOverride = false;
    const dayCountByWeek: Record<string, number> = {};
    const dayCountByMonth: Record<string, number> = {};
    const dayCountByMonthWeek: Record<string, number> = {};

    for (const pt of data.timeSeries) {
      const wk = getWeekMondayIso(pt.date);
      const mo = pt.date.slice(0, 7);
      dayCountByWeek[wk] = (dayCountByWeek[wk] ?? 0) + 1;
      dayCountByMonth[mo] = (dayCountByMonth[mo] ?? 0) + 1;
      const mwKey = `${mo}|${wk}`;
      dayCountByMonthWeek[mwKey] = (dayCountByMonthWeek[mwKey] ?? 0) + 1;
    }

    const daily = data.timeSeries.map((pt) => {
      const wk = getWeekMondayIso(pt.date);
      const mo = pt.date.slice(0, 7);
      const mwKey = `${mo}|${wk}`;
      const weekGlobal =
        localConfig.inputMode === 'week' ? localConfig.weeklyGlobalEur[wk] : undefined;
      const monthGlobal =
        localConfig.inputMode === 'month' ? localConfig.monthlyGlobalEur[mo] : undefined;
      const monthWeekGlobal =
        localConfig.inputMode === 'month'
          ? localConfig.monthlyWeeklyGlobalEur[mo]?.[wk]
          : undefined;

      let offProgram = 0;
      if (weekGlobal !== undefined) {
        anyOverride = true;
        const diff = Math.max(0, weekGlobal - (shopLocByWeek[wk] ?? 0));
        offProgram += diff / (dayCountByWeek[wk] || 1);
      }
      if (monthWeekGlobal !== undefined) {
        anyOverride = true;
        const diff = Math.max(0, monthWeekGlobal - (shopLocByMonthWeek[mwKey] ?? 0));
        offProgram += diff / (dayCountByMonthWeek[mwKey] || 1);
      } else if (
        localConfig.inputMode === 'month' &&
        !localConfig.monthlyWeeklyGlobalEur[mo] &&
        monthGlobal !== undefined
      ) {
        anyOverride = true;
        const diff = Math.max(0, monthGlobal - (shopLocByMonth[mo] ?? 0));
        offProgram += diff / (dayCountByMonth[mo] || 1);
      }
      return {
        ...pt,
        offProgramRevenueEur: offProgram,
      };
    });

    return { dailyWithOffProgram: daily, hasAnyGlobalOverride: anyOverride };
  }, [data, localConfig, shopLocByWeek, shopLocByMonth, shopLocByMonthWeek]);

  // Aggregate daily series into chosen displayGranularity (day / week / month / quarter)
  const chartSeries = React.useMemo<ChartSeriesRow[]>(() => {
    const buckets = new Map<string, ChartSeriesRow>();

    for (const pt of dailyWithOffProgram) {
      let bucketKey = pt.date;
      let label = formatShortDate(pt.date);

      if (displayGranularity === 'week') {
        bucketKey = getWeekMondayIso(pt.date);
        label = formatShortDate(bucketKey);
      } else if (displayGranularity === 'month') {
        bucketKey = pt.date.slice(0, 7);
        label = formatShortMonthLabel(bucketKey);
      } else if (displayGranularity === 'quarter') {
        bucketKey = getQuarterKey(pt.date);
        label = formatQuarterLabel(bucketKey);
      }

      const existing = buckets.get(bucketKey) ?? {
        bucketKey,
        label,
        clickAndCollectRevenueEur: 0,
        physicalRevenueEur: 0,
        shopLocRevenueEur: 0,
        offProgramRevenueEur: 0,
        globalRevenueEur: 0,
        pointsEarned: 0,
        pointsRedeemed: 0,
      };

      existing.clickAndCollectRevenueEur = round2(
        existing.clickAndCollectRevenueEur + pt.clickAndCollectRevenueEur
      );
      existing.physicalRevenueEur = round2(existing.physicalRevenueEur + pt.physicalRevenueEur);
      existing.shopLocRevenueEur = round2(existing.shopLocRevenueEur + pt.totalRevenueEur);
      existing.offProgramRevenueEur = round2(
        existing.offProgramRevenueEur + pt.offProgramRevenueEur
      );
      existing.globalRevenueEur = round2(
        existing.shopLocRevenueEur + existing.offProgramRevenueEur
      );
      existing.pointsEarned = round1(existing.pointsEarned + pt.pointsEarned);
      existing.pointsRedeemed = round1(existing.pointsRedeemed + pt.pointsRedeemed);

      buckets.set(bucketKey, existing);
    }

    return Array.from(buckets.values());
  }, [dailyWithOffProgram, displayGranularity]);

  const offProgramPeriodTotal = React.useMemo(() => {
    return round2(dailyWithOffProgram.reduce((acc, pt) => acc + pt.offProgramRevenueEur, 0));
  }, [dailyWithOffProgram]);

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-20 w-full rounded-xl" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Skeleton className="h-32 w-full rounded-xl" />
          <Skeleton className="h-32 w-full rounded-xl" />
          <Skeleton className="h-32 w-full rounded-xl" />
          <Skeleton className="h-32 w-full rounded-xl" />
        </div>
        <Skeleton className="h-80 w-full rounded-xl" />
      </div>
    );
  }

  if (error) {
    return (
      <Card className="border-destructive/40 bg-destructive/5">
        <CardContent className="p-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-destructive">
            <AlertCircle className="size-5 shrink-0" />
            <p className="text-sm font-medium">{error}</p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void fetchProfitability()}
          >
            <RefreshCw className="size-4 mr-1.5" />
            Réessayer
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (!data) {
    return null;
  }

  const shopLocRevenue = data.revenue.totalRevenueEur;
  const globalRevenue = round2(shopLocRevenue + offProgramPeriodTotal);
  const shopLocSharePercent =
    globalRevenue > 0 ? Math.round((shopLocRevenue / globalRevenue) * 1000) / 10 : 100;

  const activeInputCount =
    Object.keys(localConfig.weeklyGlobalEur).length +
    Object.keys(localConfig.monthlyGlobalEur).length +
    Object.keys(localConfig.monthlyWeeklyGlobalEur).length;

  return (
    <div className="space-y-6">
      {/* Header & Period Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold tracking-tight flex items-center gap-2">
            <TrendingUp className="size-5 text-primary" />
            Rentabilité privée — {storeName}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Du {formatFullDate(data.fromDate)} au {formatFullDate(data.toDate)} • CA fidélité
            ShopLoc (Click &amp; Collect &amp; caisse avec code client), points et cadeaux
          </p>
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
                onClick={() => handlePeriodChange(opt.value)}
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
            onClick={() => void fetchProfitability()}
            disabled={loading}
            className="h-8 text-xs gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Actualiser</span>
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between text-xs">
              <span>{hasAnyGlobalOverride ? 'CA Global saisi' : 'CA Global estimé'}</span>
              <Euro className="size-4 text-primary" />
            </CardDescription>
            <CardTitle className="text-2xl font-bold">{formatEur(globalRevenue)}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground space-y-1">
            <div className="flex items-center justify-between">
              <span>Part ShopLoc :</span>
              <Badge variant="secondary" className="text-[11px] font-semibold">
                <Percent className="size-3 mr-1" />
                {shopLocSharePercent} %
              </Badge>
            </div>
            <div>Hors programme (local) : {formatEur(offProgramPeriodTotal)}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between text-xs">
              <span>CA Fidélité ShopLoc</span>
              <TrendingUp className="size-4 text-emerald-600" />
            </CardDescription>
            <CardTitle className="text-2xl font-bold">{formatEur(shopLocRevenue)}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground space-y-1">
            <div>
              Click &amp; Collect : {formatEur(data.revenue.clickAndCollectRevenueEur)} (
              {data.revenue.clickAndCollectTransactions} cmd)
            </div>
            <div>
              Magasin fidélité : {formatEur(data.revenue.physicalRevenueEur)} (
              {data.revenue.physicalTransactions} enc.)
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between text-xs">
              <span>Points distribués vs consommés</span>
              <Coins className="size-4 text-amber-500" />
            </CardDescription>
            <CardTitle className="text-2xl font-bold">
              {data.points.pointsEarned.toLocaleString('fr-FR')} /{' '}
              <span className="text-muted-foreground font-semibold">
                {data.points.pointsRedeemed.toLocaleString('fr-FR')}
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground space-y-1">
            <div>
              Solde net :{' '}
              <span className="font-semibold text-foreground">
                {data.points.netPointsBalance >= 0 ? '+' : ''}
                {data.points.netPointsBalance.toLocaleString('fr-FR')} pts
              </span>
            </div>
            <div>
              {data.points.earnTransactions} crédits • {data.points.redeemTransactions} débits
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between text-xs">
              <span>Cadeaux réclamés</span>
              <Gift className="size-4 text-pink-500" />
            </CardDescription>
            <CardTitle className="text-2xl font-bold">
              {data.gifts.totalGiftsRedeemed}{' '}
              <span className="text-sm font-normal text-muted-foreground">lots</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground space-y-1">
            <div>
              Valeur marchande cumulée :{' '}
              <span className="font-semibold text-foreground">
                {formatEur(data.gifts.totalMarketValueEur)}
              </span>
            </div>
            <div>{data.gifts.topGifts.length} références distinctes</div>
          </CardContent>
        </Card>
      </div>

      {/* Local-only Global CA Entry (4 weeks or 12 months) */}
      <Card className="border-dashed">
        <CardHeader className="pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <HardDrive className="size-4 text-primary" />
                Saisie du CA global (hors serveur — localStorage)
              </CardTitle>
              <CardDescription className="text-xs mt-0.5">
                Renseignez votre CA global (total caisse + ShopLoc) par semaine ou par mois. Le CA
                hors programme affiché dans le graphique est calculé automatiquement (CA global − CA
                ShopLoc) ; si aucun montant n&apos;est saisi, la vue reste inchangée.
              </CardDescription>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="inline-flex rounded-lg border p-0.5 bg-muted/40">
                <button
                  type="button"
                  onClick={() => updateLocalConfig((prev) => ({ ...prev, inputMode: 'week' }))}
                  className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                    localConfig.inputMode === 'week'
                      ? 'bg-primary text-primary-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Par semaine (4 sem.)
                </button>
                <button
                  type="button"
                  onClick={() => updateLocalConfig((prev) => ({ ...prev, inputMode: 'month' }))}
                  className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                    localConfig.inputMode === 'month'
                      ? 'bg-primary text-primary-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Par mois (12 mois)
                </button>
              </div>

              {activeInputCount > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-xs text-muted-foreground hover:text-destructive"
                  onClick={handleClearLocalInputs}
                >
                  <Trash2 className="size-3.5 mr-1" />
                  Réinitialiser
                </Button>
              )}
            </div>
          </div>
        </CardHeader>

        <CardContent>
          {localConfig.inputMode === 'week' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {last4Weeks.map((weekStart) => {
                const value = localConfig.weeklyGlobalEur[weekStart];
                const shopLocRef = shopLocByWeek[weekStart] ?? 0;
                return (
                  <div key={weekStart} className="rounded-lg border p-3 bg-card/50 space-y-1.5">
                    <label
                      htmlFor={`week-${weekStart}`}
                      className="text-xs font-medium flex items-center justify-between"
                    >
                      <span className="flex items-center gap-1.5">
                        <Calendar className="size-3.5 text-muted-foreground" />
                        Sem. du {formatShortDate(weekStart)}
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        ShopLoc : {formatEur(shopLocRef)}
                      </span>
                    </label>
                    <Input
                      id={`week-${weekStart}`}
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="CA global (€)"
                      value={value !== undefined ? String(value) : ''}
                      onChange={(e) => handleGlobalInputChange('week', weekStart, e.target.value)}
                      className="h-8 text-xs"
                    />
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {last12Months.map((monthKey) => {
                  const value = localConfig.monthlyGlobalEur[monthKey];
                  const shopLocRef = shopLocByMonth[monthKey] ?? 0;
                  const monthWeeksMap = localConfig.monthlyWeeklyGlobalEur[monthKey] ?? {};
                  const hasMonthWeeks = Object.keys(monthWeeksMap).length > 0;
                  const weeklyShare = round2(
                    Object.values(monthWeeksMap).reduce((sum, v) => sum + v, 0)
                  );
                  const isSelected = selectedMonthForWeeks === monthKey;

                  return (
                    <div
                      key={monthKey}
                      className={`rounded-lg border p-3 space-y-2 transition-colors ${
                        isSelected ? 'border-primary bg-primary/5' : 'bg-card/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <label
                          htmlFor={`month-${monthKey}`}
                          className="text-xs font-medium truncate"
                        >
                          {formatMonthLabel(monthKey)}
                        </label>
                        <button
                          type="button"
                          onClick={() => setSelectedMonthForWeeks(isSelected ? null : monthKey)}
                          className={`text-[10px] px-1.5 py-0.5 rounded border cursor-pointer transition-colors shrink-0 ${
                            isSelected
                              ? 'bg-primary text-primary-foreground border-primary'
                              : 'text-muted-foreground hover:text-foreground border-border'
                          }`}
                        >
                          {isSelected ? 'Fermer' : 'Semaines'}
                        </button>
                      </div>

                      <Input
                        id={`month-${monthKey}`}
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="CA global (€)"
                        disabled={hasMonthWeeks}
                        value={
                          hasMonthWeeks
                            ? String(weeklyShare)
                            : value !== undefined
                              ? String(value)
                              : ''
                        }
                        onChange={(e) => handleGlobalInputChange('month', monthKey, e.target.value)}
                        className="h-8 text-xs"
                      />

                      {hasMonthWeeks && (
                        <div className="text-[10px] text-amber-500 font-medium">
                          Calculé depuis les semaines ({formatEur(weeklyShare)})
                        </div>
                      )}

                      {shopLocRef > 0 && (
                        <div className="text-[10px] text-muted-foreground">
                          ShopLoc : {formatEur(shopLocRef)}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {selectedMonthForWeeks && (
                <div className="rounded-xl border border-primary/40 bg-primary/5 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-semibold flex items-center gap-2">
                      <Calendar className="size-4 text-primary" />
                      <span>Détail des semaines — {formatMonthLabel(selectedMonthForWeeks)}</span>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs"
                      onClick={() => setSelectedMonthForWeeks(null)}
                    >
                      Fermer
                    </Button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                    {getWeeksInMonth(selectedMonthForWeeks).map((weekStart) => {
                      const wkVal =
                        localConfig.monthlyWeeklyGlobalEur[selectedMonthForWeeks]?.[weekStart];
                      const wkShopLoc = shopLocByWeek[weekStart] ?? 0;
                      return (
                        <div
                          key={weekStart}
                          className="rounded-lg border bg-background p-2.5 space-y-1.5"
                        >
                          <label
                            htmlFor={`month-week-${weekStart}`}
                            className="text-xs font-medium flex items-center justify-between gap-1"
                          >
                            <span>Sem. {formatShortDate(weekStart)}</span>
                            {wkShopLoc > 0 && (
                              <span className="text-[10px] text-muted-foreground">
                                {formatEur(wkShopLoc)}
                              </span>
                            )}
                          </label>
                          <Input
                            id={`month-week-${weekStart}`}
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="CA global (€)"
                            value={wkVal !== undefined ? String(wkVal) : ''}
                            onChange={(e) =>
                              handleMonthWeekInputChange(
                                selectedMonthForWeeks,
                                weekStart,
                                e.target.value
                              )
                            }
                            className="h-8 text-xs"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Display granularity selector for charts */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs font-medium text-muted-foreground">
          Affichage des graphiques :
        </span>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(DISPLAY_GRANULARITY_LABELS) as DisplayGranularity[]).map((gran) => {
            const active = displayGranularity === gran;
            return (
              <button
                key={gran}
                type="button"
                onClick={() => setDisplayGranularity(gran)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                  active
                    ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                    : 'bg-background text-muted-foreground hover:text-foreground hover:bg-muted/60'
                }`}
              >
                <span
                  className={`size-2 rounded-full ${
                    active ? 'bg-primary-foreground' : 'bg-muted-foreground/40'
                  }`}
                />
                {DISPLAY_GRANULARITY_LABELS[gran]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Stacked Full-Width Charts */}
      <div className="grid grid-cols-1 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold">
              Évolution du Chiffre d&apos;Affaires (€)
            </CardTitle>
            <CardDescription className="text-xs">
              {hasAnyGlobalOverride
                ? 'CA Global ajusté selon votre saisie locale, CA Fidélité ShopLoc (Click & Collect + Magasin) et CA hors programme'
                : 'CA Fidélité ShopLoc (Click & Collect + Magasin avec code client)'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={REVENUE_CHART_CONFIG} className="h-[300px] w-full">
              <AreaChart data={chartSeries} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="fillClickAndCollect" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="fillPhysical" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.24} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="fillOffProgram" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  minTickGap={2}
                  interval={chartSeries.length <= 16 ? 0 : 'preserveStartEnd'}
                  fontSize={11}
                />
                <YAxis tickLine={false} axisLine={false} width={48} fontSize={11} />
                <ChartTooltip content={<ChartTooltipContent valueSuffix=" €" />} />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                <Area
                  type="monotone"
                  dataKey="clickAndCollectRevenueEur"
                  name="Click & Collect (ShopLoc)"
                  stroke="#10b981"
                  strokeWidth={2.2}
                  fill="url(#fillClickAndCollect)"
                />
                <Area
                  type="monotone"
                  dataKey="physicalRevenueEur"
                  name="Magasin Fidélité (ShopLoc)"
                  stroke="#6366f1"
                  strokeWidth={2.2}
                  fill="url(#fillPhysical)"
                />
                {hasAnyGlobalOverride && (
                  <Area
                    type="monotone"
                    dataKey="offProgramRevenueEur"
                    name="Hors programme (local)"
                    stroke="#f59e0b"
                    strokeWidth={2}
                    strokeDasharray="4 4"
                    fill="url(#fillOffProgram)"
                  />
                )}
              </AreaChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold">Points distribués vs consommés</CardTitle>
            <CardDescription className="text-xs">
              Flux des points fidélité (
              {DISPLAY_GRANULARITY_LABELS[displayGranularity].toLowerCase()})
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={POINTS_CHART_CONFIG} className="h-[300px] w-full">
              <AreaChart data={chartSeries} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="fillPointsEarned" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="fillPointsRedeemed" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#ec4899" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#ec4899" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  minTickGap={2}
                  interval={chartSeries.length <= 16 ? 0 : 'preserveStartEnd'}
                  fontSize={11}
                />
                <YAxis tickLine={false} axisLine={false} width={48} fontSize={11} />
                <ChartTooltip content={<ChartTooltipContent valueSuffix=" pts" />} />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                <Area
                  type="monotone"
                  dataKey="pointsEarned"
                  name="Points distribués (EARN)"
                  stroke="#10b981"
                  strokeWidth={2.2}
                  fill="url(#fillPointsEarned)"
                />
                <Area
                  type="monotone"
                  dataKey="pointsRedeemed"
                  name="Points consommés (REDEEM)"
                  stroke="#ec4899"
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  fill="url(#fillPointsRedeemed)"
                />
              </AreaChart>
            </ChartContainer>
          </CardContent>
        </Card>
      </div>

      {/* Top Gifts Ranking */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <Award className="size-4 text-amber-500" />
            Cadeaux réclamés ({data.gifts.topGifts.length})
          </CardTitle>
          <CardDescription className="text-xs">
            Liste complète des lots échangés dans votre établissement sur la période et leur valeur
            marchande cumulée
          </CardDescription>
        </CardHeader>
        <CardContent>
          {data.gifts.topGifts.length === 0 ? (
            <p className="text-xs text-muted-foreground py-4 text-center">
              Aucun cadeau réclamé sur cette période.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b text-muted-foreground text-left">
                    <th className="py-2 pr-3 font-medium">#</th>
                    <th className="py-2 pr-3 font-medium">Cadeau</th>
                    <th className="py-2 pr-3 font-medium text-right">Quantité</th>
                    <th className="py-2 pr-3 font-medium text-right">Points consommés</th>
                    <th className="py-2 pr-3 font-medium text-right">Valeur unitaire</th>
                    <th className="py-2 font-medium text-right">Valeur cumulée</th>
                  </tr>
                </thead>
                <tbody>
                  {data.gifts.topGifts.map((gift, index) => (
                    <tr key={gift.giftUid} className="border-b last:border-b-0">
                      <td className="py-2.5 pr-3 font-semibold text-muted-foreground">
                        {index + 1}
                      </td>
                      <td className="py-2.5 pr-3 font-medium">{gift.giftName}</td>
                      <td className="py-2.5 pr-3 text-right font-semibold">
                        {gift.quantityRedeemed}
                      </td>
                      <td className="py-2.5 pr-3 text-right text-muted-foreground">
                        {gift.pointsCostTotal.toLocaleString('fr-FR')} pts
                      </td>
                      <td className="py-2.5 pr-3 text-right text-muted-foreground">
                        {formatEur(gift.unitMarketValueEur)}
                      </td>
                      <td className="py-2.5 text-right font-semibold text-foreground">
                        {formatEur(gift.totalMarketValueEur)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
