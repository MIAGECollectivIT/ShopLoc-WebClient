import * as React from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { TrendingUp, Car, Bus, Euro, Store, Sparkles, AlertCircle, RefreshCw } from 'lucide-react';
import { getAdminEconomicImpact } from '@/lib/api/observability';
import type { AdminEconomicImpactResponse, VfpStatusFilter } from '@/types/observability';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { AdminCsvExportBar } from '@/components/AdminCsvExportBar';

function formatEur(value: number): string {
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 2,
  }).format(value);
}

function formatDateLabel(isoDate: string): string {
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
}

function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function getPresetDates(days: number): { from: string; to: string } {
  const end = new Date();
  const start = new Date(end);
  start.setDate(end.getDate() - (days - 1));
  return { from: toIsoDate(start), to: toIsoDate(end) };
}

export function AdminEconomicImpactDashboard() {
  const initialRange = React.useMemo(() => getPresetDates(30), []);
  const [from, setFrom] = React.useState(initialRange.from);
  const [to, setTo] = React.useState(initialRange.to);
  const [category, setCategory] = React.useState('ALL');
  const [vfpStatus, setVfpStatus] = React.useState<VfpStatusFilter>('ALL');

  const [data, setData] = React.useState<AdminEconomicImpactResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadData = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await getAdminEconomicImpact({ from, to, category, vfpStatus });
      setData(response);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors du chargement des indicateurs.');
    } finally {
      setLoading(false);
    }
  }, [from, to, category, vfpStatus]);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  const applyPreset = (days: number) => {
    const next = getPresetDates(days);
    setFrom(next.from);
    setTo(next.to);
  };

  return (
    <div className="space-y-6">
      {/* Interactive Filters Bar */}
      <Card>
        <CardContent className="pt-5">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="flex flex-wrap items-end gap-3">
              <div className="space-y-1">
                <label htmlFor="econ-from" className="text-xs font-medium text-muted-foreground">
                  Du
                </label>
                <input
                  id="econ-from"
                  type="date"
                  value={from}
                  max={to}
                  onChange={(e) => setFrom(e.target.value)}
                  className="h-9 rounded-md border border-input bg-background px-3 text-xs"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="econ-to" className="text-xs font-medium text-muted-foreground">
                  Au
                </label>
                <input
                  id="econ-to"
                  type="date"
                  value={to}
                  min={from}
                  onChange={(e) => setTo(e.target.value)}
                  className="h-9 rounded-md border border-input bg-background px-3 text-xs"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="econ-category"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Secteur / Catégorie
                </label>
                <select
                  id="econ-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="h-9 rounded-md border border-input bg-background px-3 text-xs min-w-[160px]"
                >
                  <option value="ALL">Toutes les catégories</option>
                  {(data?.availableCategories ?? []).map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label htmlFor="econ-vfp" className="text-xs font-medium text-muted-foreground">
                  Statut client
                </label>
                <select
                  id="econ-vfp"
                  value={vfpStatus}
                  onChange={(e) => setVfpStatus(e.target.value as VfpStatusFilter)}
                  className="h-9 rounded-md border border-input bg-background px-3 text-xs"
                >
                  <option value="ALL">Tous (VFP + Standard)</option>
                  <option value="VFP">Clients VFP uniquement</option>
                  <option value="STANDARD">Clients Standard uniquement</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => applyPreset(30)}>
                30 j
              </Button>
              <Button variant="outline" size="sm" onClick={() => applyPreset(90)}>
                90 j
              </Button>
              <Button variant="outline" size="sm" onClick={() => applyPreset(365)}>
                1 an
              </Button>
              <Button variant="ghost" size="sm" onClick={() => void loadData()} disabled={loading}>
                <RefreshCw className={`size-3.5 mr-1 ${loading ? 'animate-spin' : ''}`} />
                Actualiser
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {error && (
        <Card className="border-destructive/40 bg-destructive/5">
          <CardContent className="pt-5 flex items-center justify-between gap-3 text-sm text-destructive">
            <div className="flex items-center gap-2">
              <AlertCircle className="size-4 shrink-0" />
              <span>{error}</span>
            </div>
            <Button variant="outline" size="sm" onClick={() => void loadData()}>
              Réessayer
            </Button>
          </CardContent>
        </Card>
      )}

      {loading && !data ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-xl" />
          ))}
        </div>
      ) : (
        data && (
          <>
            {/* KPI Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription className="flex items-center justify-between text-xs">
                    <span>ROI Collectivité</span>
                    <TrendingUp className="size-4 text-emerald-600" />
                  </CardDescription>
                  <CardTitle className="text-2xl font-bold text-emerald-600">
                    {data.summary.municipalityRoiMultiplier.toFixed(2)}x
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground">
                  1 € investi = {formatEur(data.summary.municipalityRoiMultiplier)} de CA (
                  {data.summary.municipalityRoiPercent >= 0 ? '+' : ''}
                  {data.summary.municipalityRoiPercent.toFixed(1)} %)
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardDescription className="flex items-center justify-between text-xs">
                    <span>Chiffre d&apos;affaires local</span>
                    <Euro className="size-4 text-primary" />
                  </CardDescription>
                  <CardTitle className="text-2xl font-bold">
                    {formatEur(data.summary.totalRevenueEur)}
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground">
                  {data.summary.totalTransactions.toLocaleString('fr-FR')} achats &bull; Panier
                  moyen {formatEur(data.summary.averageBasketEur)}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardDescription className="flex items-center justify-between text-xs">
                    <span>Avantages mobilité distribués</span>
                    <div className="flex items-center gap-1 text-sky-600">
                      <Car className="size-3.5" />
                      <Bus className="size-3.5" />
                    </div>
                  </CardDescription>
                  <CardTitle className="text-2xl font-bold">
                    {formatEur(data.summary.mobilityCostEur)}
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground">
                  {data.summary.parkingUsageCount} parkings (
                  {formatEur(data.summary.parkingCostEur)}) &bull; {data.summary.transitUsageCount}{' '}
                  transports ({formatEur(data.summary.transitCostEur)})
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardDescription className="flex items-center justify-between text-xs">
                    <span>Coût boutiques partenaires</span>
                    <Store className="size-4 text-amber-600" />
                  </CardDescription>
                  <CardTitle className="text-2xl font-bold">
                    {formatEur(data.summary.partnerCostEur)}
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground">
                  Valeur comptable des lots fidélité offerts sur la période
                </CardContent>
              </Card>
            </div>

            {/* Mobility vs Revenue Correlation + VFP Dynamics */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    Corrélation Avantages Mobilité vs Chiffre d&apos;Affaires
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Montant quotidien des aides mobilité (stationnement + transport) face au CA
                    généré
                  </CardDescription>
                </CardHeader>
                <CardContent className="h-72">
                  {data.mobilityVsRevenueSeries.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
                      Aucune donnée sur cette période.
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={data.mobilityVsRevenueSeries}>
                        <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                        <XAxis
                          dataKey="date"
                          tickFormatter={formatDateLabel}
                          tick={{ fontSize: 11 }}
                        />
                        <YAxis yAxisId="left" tick={{ fontSize: 11 }} />
                        <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} />
                        <Tooltip
                          labelFormatter={(l) => formatDateLabel(String(l))}
                          formatter={(value, name) => [formatEur(Number(value ?? 0)), String(name)]}
                        />
                        <Legend wrapperStyle={{ fontSize: 12 }} />
                        <Bar
                          yAxisId="right"
                          dataKey="mobilityCostEur"
                          name="Aides mobilité (€)"
                          fill="#0ea5e9"
                          radius={[4, 4, 0, 0]}
                        />
                        <Line
                          yAxisId="left"
                          type="monotone"
                          dataKey="revenueEur"
                          name="CA local (€)"
                          stroke="#10b981"
                          strokeWidth={2}
                          dot={false}
                        />
                      </ComposedChart>
                    </ResponsiveContainer>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <CardTitle className="text-base flex items-center gap-1.5">
                        <Sparkles className="size-4 text-amber-500" />
                        <span>Dynamique VFP vs Standard</span>
                      </CardTitle>
                      <CardDescription className="text-xs">
                        Contribution au chiffre d&apos;affaires selon le statut de fidélité
                      </CardDescription>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Badge variant="secondary" className="text-[11px]">
                        VFP : {data.vfpDynamics.vfpSharePercent.toFixed(1)} %
                      </Badge>
                      <Badge variant="outline" className="text-[11px]">
                        Standard : {data.vfpDynamics.standardSharePercent.toFixed(1)} %
                      </Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="h-72">
                  {data.vfpDynamics.series.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
                      Aucune donnée VFP sur cette période.
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={data.vfpDynamics.series}>
                        <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                        <XAxis
                          dataKey="date"
                          tickFormatter={formatDateLabel}
                          tick={{ fontSize: 11 }}
                        />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip
                          labelFormatter={(l) => formatDateLabel(String(l))}
                          formatter={(value, name) => [formatEur(Number(value ?? 0)), String(name)]}
                        />
                        <Legend wrapperStyle={{ fontSize: 12 }} />
                        <Area
                          type="monotone"
                          dataKey="vfpRevenueEur"
                          name="CA Clients VFP (€)"
                          stackId="1"
                          stroke="#f59e0b"
                          fill="#f59e0b"
                          fillOpacity={0.35}
                        />
                        <Area
                          type="monotone"
                          dataKey="standardRevenueEur"
                          name="CA Clients Standard (€)"
                          stackId="1"
                          stroke="#6366f1"
                          fill="#6366f1"
                          fillOpacity={0.25}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Attendance Matrix by Sector & Channel */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Matrice de fréquentation par secteur et canal
                </CardTitle>
                <CardDescription className="text-xs">
                  Répartition des passages en boutique physique et commandes Click &amp; Collect
                </CardDescription>
              </CardHeader>
              <CardContent>
                {data.attendanceMatrix.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-6 text-center">
                    Aucune donnée de fréquentation sur ce périmètre.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b text-muted-foreground text-left">
                          <th className="py-2 pr-4 font-medium">Secteur</th>
                          <th className="py-2 px-3 font-medium text-right">Tx C&amp;C</th>
                          <th className="py-2 px-3 font-medium text-right">CA C&amp;C</th>
                          <th className="py-2 px-3 font-medium text-right">Tx Physique</th>
                          <th className="py-2 px-3 font-medium text-right">CA Physique</th>
                          <th className="py-2 px-3 font-medium text-right">Total Tx</th>
                          <th className="py-2 pl-3 font-medium text-right">CA Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.attendanceMatrix.map((row) => (
                          <tr key={row.category} className="border-b last:border-0">
                            <td className="py-2.5 pr-4 font-medium">{row.category}</td>
                            <td className="py-2.5 px-3 text-right">{row.clickAndCollectTx}</td>
                            <td className="py-2.5 px-3 text-right">
                              {formatEur(row.clickAndCollectRevenueEur)}
                            </td>
                            <td className="py-2.5 px-3 text-right">{row.physicalTx}</td>
                            <td className="py-2.5 px-3 text-right">
                              {formatEur(row.physicalRevenueEur)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-semibold">{row.totalTx}</td>
                            <td className="py-2.5 pl-3 text-right font-semibold">
                              {formatEur(row.totalRevenueEur)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>

            <AdminCsvExportBar defaultFrom={from} defaultTo={to} />
          </>
        )
      )}
    </div>
  );
}
