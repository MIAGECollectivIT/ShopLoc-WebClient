import * as React from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { ShoppingBag, Store, Gift, Award, Package, AlertCircle, RefreshCw } from 'lucide-react';
import { getAdminDecisionSupport } from '@/lib/api/observability';
import type { AdminDecisionSupportResponse } from '@/types/observability';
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

export function AdminDecisionSupportDashboard() {
  const initialRange = React.useMemo(() => getPresetDates(30), []);
  const [from, setFrom] = React.useState(initialRange.from);
  const [to, setTo] = React.useState(initialRange.to);
  const [category, setCategory] = React.useState('ALL');

  const [data, setData] = React.useState<AdminDecisionSupportResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadData = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await getAdminDecisionSupport({ from, to, category });
      setData(response);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors du chargement des indicateurs.');
    } finally {
      setLoading(false);
    }
  }, [from, to, category]);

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
      {/* Filters Bar */}
      <Card>
        <CardContent className="pt-5">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="flex flex-wrap items-end gap-3">
              <div className="space-y-1">
                <label htmlFor="dec-from" className="text-xs font-medium text-muted-foreground">
                  Du
                </label>
                <input
                  id="dec-from"
                  type="date"
                  value={from}
                  max={to}
                  onChange={(e) => setFrom(e.target.value)}
                  className="h-9 rounded-md border border-input bg-background px-3 text-xs"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="dec-to" className="text-xs font-medium text-muted-foreground">
                  Au
                </label>
                <input
                  id="dec-to"
                  type="date"
                  value={to}
                  min={from}
                  onChange={(e) => setTo(e.target.value)}
                  className="h-9 rounded-md border border-input bg-background px-3 text-xs"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="dec-category" className="text-xs font-medium text-muted-foreground">
                  Secteur / Catégorie
                </label>
                <select
                  id="dec-category"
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
            {/* Summary KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription className="flex items-center justify-between text-xs">
                    <span>Click &amp; Collect</span>
                    <ShoppingBag className="size-4 text-indigo-500" />
                  </CardDescription>
                  <CardTitle className="text-2xl font-bold">
                    {formatEur(data.channelSummary.clickAndCollectRevenueEur)}
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground">
                  {data.channelSummary.clickAndCollectSharePercent.toFixed(1)} % du CA &bull;{' '}
                  {data.channelSummary.clickAndCollectTx.toLocaleString('fr-FR')} commandes
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardDescription className="flex items-center justify-between text-xs">
                    <span>Ventes en boutique physique</span>
                    <Store className="size-4 text-emerald-600" />
                  </CardDescription>
                  <CardTitle className="text-2xl font-bold">
                    {formatEur(data.channelSummary.physicalRevenueEur)}
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground">
                  {data.channelSummary.physicalSharePercent.toFixed(1)} % du CA &bull;{' '}
                  {data.channelSummary.physicalTx.toLocaleString('fr-FR')} passages
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardDescription className="flex items-center justify-between text-xs">
                    <span>Cadeaux réclamés</span>
                    <Gift className="size-4 text-amber-500" />
                  </CardDescription>
                  <CardTitle className="text-2xl font-bold">
                    {data.channelSummary.totalGiftsRedeemed.toLocaleString('fr-FR')}
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground">
                  Valeur comptable : {formatEur(data.channelSummary.totalGiftsValueEur)}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardDescription className="flex items-center justify-between text-xs">
                    <span>Partenaires contributeurs</span>
                    <Award className="size-4 text-primary" />
                  </CardDescription>
                  <CardTitle className="text-2xl font-bold">
                    {data.channelSummary.activeContributingStores}
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground">
                  Commerçants actifs sur la période
                </CardContent>
              </Card>
            </div>

            {/* Channel Evolution Chart */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Évolution Click &amp; Collect vs Ventes physiques
                </CardTitle>
                <CardDescription className="text-xs">
                  Comparaison journalière du chiffre d&apos;affaires généré par canal
                </CardDescription>
              </CardHeader>
              <CardContent className="h-72">
                {data.channelEvolutionSeries.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
                    Aucune donnée sur cette période.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data.channelEvolutionSeries}>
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
                        dataKey="clickAndCollectRevenueEur"
                        name="Click & Collect (€)"
                        stroke="#6366f1"
                        fill="#6366f1"
                        fillOpacity={0.3}
                      />
                      <Area
                        type="monotone"
                        dataKey="physicalRevenueEur"
                        name="Boutique physique (€)"
                        stroke="#10b981"
                        fill="#10b981"
                        fillOpacity={0.25}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            {/* Top Products & Top Gifts */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-1.5">
                    <Package className="size-4 text-primary" />
                    <span>Produits phares (tendances)</span>
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Articles les plus vendus et chiffre d&apos;affaires associé
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {data.topProducts.length === 0 ? (
                    <p className="text-xs text-muted-foreground py-6 text-center">
                      Aucune vente de produit enregistrée sur la période.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {data.topProducts.map((item, idx) => (
                        <div
                          key={`${item.storeUid}-${item.productName}`}
                          className="flex items-center justify-between gap-3 py-2 border-b last:border-0 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold truncate">
                              #{idx + 1} {item.productName}
                            </p>
                            <p className="text-muted-foreground truncate">
                              {item.storeName} &bull; {item.category}
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="font-semibold">{formatEur(item.revenueEur)}</p>
                            <p className="text-muted-foreground">
                              {item.quantitySold.toLocaleString('fr-FR')} vendus
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-1.5">
                    <Gift className="size-4 text-amber-500" />
                    <span>Cadeaux les plus plébiscités</span>
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Récompenses fidélité les plus réclamées et valeur comptable
                  </CardDescription>
                </CardHeader>
                <CardContent className="h-72">
                  {data.topGifts.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
                      Aucun cadeau réclamé sur cette période.
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={data.topGifts} layout="vertical" margin={{ left: 16 }}>
                        <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                        <XAxis type="number" tick={{ fontSize: 11 }} />
                        <YAxis
                          type="category"
                          dataKey="giftName"
                          width={140}
                          tick={{ fontSize: 11 }}
                        />
                        <Tooltip
                          formatter={(value, name) => [
                            name === 'Valeur comptable (€)'
                              ? formatEur(Number(value ?? 0))
                              : Number(value ?? 0),
                            String(name),
                          ]}
                        />
                        <Legend wrapperStyle={{ fontSize: 12 }} />
                        <Bar
                          dataKey="quantityRedeemed"
                          name="Quantité réclamée"
                          fill="#f59e0b"
                          radius={[0, 4, 4, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Top Contributing Merchants Ranking */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-1.5">
                  <Award className="size-4 text-emerald-600" />
                  <span>Classement des commerçants partenaires les plus contributeurs</span>
                </CardTitle>
                <CardDescription className="text-xs">
                  Contribution au chiffre d&apos;affaires local et au programme de fidélité
                </CardDescription>
              </CardHeader>
              <CardContent>
                {data.topMerchants.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-6 text-center">
                    Aucun commerçant actif sur cette période.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b text-muted-foreground text-left">
                          <th className="py-2 pr-4 font-medium">Rang &amp; Commerce</th>
                          <th className="py-2 px-3 font-medium">Secteur</th>
                          <th className="py-2 px-3 font-medium text-right">CA Total</th>
                          <th className="py-2 px-3 font-medium text-right">C&amp;C</th>
                          <th className="py-2 px-3 font-medium text-right">Physique</th>
                          <th className="py-2 px-3 font-medium text-right">Points distribués</th>
                          <th className="py-2 pl-3 font-medium text-right">Cadeaux (valeur)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.topMerchants.map((m, idx) => (
                          <tr key={m.storeUid} className="border-b last:border-0">
                            <td className="py-2.5 pr-4 font-semibold">
                              #{idx + 1} {m.storeName}
                            </td>
                            <td className="py-2.5 px-3">
                              <Badge variant="outline" className="text-[11px]">
                                {m.category}
                              </Badge>
                            </td>
                            <td className="py-2.5 px-3 text-right font-semibold">
                              {formatEur(m.totalRevenueEur)}
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              {formatEur(m.clickAndCollectRevenueEur)}
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              {formatEur(m.physicalRevenueEur)}
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              {m.pointsEarned.toLocaleString('fr-FR')} pts
                            </td>
                            <td className="py-2.5 pl-3 text-right">
                              {m.giftsRedeemedCount} ({formatEur(m.giftsValueEur)})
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
