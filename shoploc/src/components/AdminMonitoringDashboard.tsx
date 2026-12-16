import * as React from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  Activity,
  AlertTriangle,
  Cpu,
  Database,
  ExternalLink,
  HardDrive,
  RefreshCw,
  Server,
} from 'lucide-react';
import { getAdminMonitoringSnapshot } from '@/lib/api/monitoring';
import type { MonitoringEnv, MonitoringSnapshot, MonitoringWindow } from '@/types/monitoring';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';

function formatTimeLabel(iso: string, windowRange: MonitoringWindow): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  if (windowRange === '24h' || windowRange === '7d') {
    return d.toLocaleString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

export function AdminMonitoringDashboard() {
  const [env, setEnv] = React.useState<MonitoringEnv>('prod');
  const [windowRange, setWindowRange] = React.useState<MonitoringWindow>('1h');
  const [data, setData] = React.useState<MonitoringSnapshot | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadSnapshot = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const snapshot = await getAdminMonitoringSnapshot(env, windowRange);
      setData(snapshot);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors du chargement des métriques.');
    } finally {
      setLoading(false);
    }
  }, [env, windowRange]);

  React.useEffect(() => {
    void loadSnapshot();
  }, [loadSnapshot]);

  const chartData = React.useMemo(
    () =>
      (data?.series ?? []).map((p) => ({
        ...p,
        label: formatTimeLabel(p.timestamp, windowRange),
      })),
    [data, windowRange]
  );

  return (
    <div className="space-y-6">
      {/* Controls Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border bg-card">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant={env === 'prod' ? 'default' : 'outline'}
            onClick={() => setEnv('prod')}
            className="text-xs h-8"
          >
            Production (shoploc)
          </Button>
          <Button
            size="sm"
            variant={env === 'dev' ? 'default' : 'outline'}
            onClick={() => setEnv('dev')}
            className="text-xs h-8"
          >
            Développement (shoploc-dev)
          </Button>

          <div className="h-4 w-px bg-border mx-1 hidden sm:block" />

          {(['1h', '6h', '24h', '7d'] as MonitoringWindow[]).map((w) => (
            <Button
              key={w}
              size="sm"
              variant={windowRange === w ? 'secondary' : 'ghost'}
              onClick={() => setWindowRange(w)}
              className="text-xs h-8 px-2.5"
            >
              {w}
            </Button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {data?.collectedAt && (
            <span className="text-[11px] text-muted-foreground hidden md:inline">
              Maj : {formatTimeLabel(data.collectedAt, '1h')}
            </span>
          )}
          <Button
            size="sm"
            variant="outline"
            onClick={() => void loadSnapshot()}
            disabled={loading}
            className="text-xs h-8 gap-1.5"
          >
            <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Actualiser</span>
          </Button>
          <Button
            size="sm"
            variant="default"
            render={<a href="/admin/grafana/" target="_blank" rel="noopener noreferrer" />}
            className="text-xs h-8 gap-1.5"
          >
            <ExternalLink className="size-3.5" />
            <span>Ouvrir Grafana</span>
          </Button>
        </div>
      </div>

      {error && (
        <Card className="border-destructive/40 bg-destructive/5">
          <CardContent className="pt-6 text-sm text-destructive flex items-center gap-2">
            <AlertTriangle className="size-4 shrink-0" />
            <span>{error}</span>
          </CardContent>
        </Card>
      )}

      {!loading && data && !data.prometheusAvailable && (
        <Card className="border-amber-500/40 bg-amber-500/5">
          <CardContent className="pt-6 text-sm text-amber-700 dark:text-amber-300 flex items-center gap-2">
            <AlertTriangle className="size-4 shrink-0" />
            <span>
              Prometheus interne non joignable depuis cet environnement (normal en développement
              local sans cluster K3s).
            </span>
          </CardContent>
        </Card>
      )}

      {/* Node & Global Health KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5 text-xs">
              <Cpu className="size-3.5" /> CPU Node (shoploc-server)
            </CardDescription>
            <CardTitle className="text-2xl">
              {loading ? <Skeleton className="h-7 w-16" /> : `${data?.node.cpuPercent ?? 0}%`}
            </CardTitle>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5 text-xs">
              <Server className="size-3.5" /> RAM Node
            </CardDescription>
            <CardTitle className="text-2xl">
              {loading ? <Skeleton className="h-7 w-16" /> : `${data?.node.memoryPercent ?? 0}%`}
            </CardTitle>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5 text-xs">
              <HardDrive className="size-3.5" /> Disque Racine (/)
            </CardDescription>
            <CardTitle className="text-2xl">
              {loading ? <Skeleton className="h-7 w-16" /> : `${data?.node.diskPercent ?? 0}%`}
            </CardTitle>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5 text-xs">
              <AlertTriangle className="size-3.5" /> Alertes Actives
            </CardDescription>
            <CardTitle className="text-2xl">
              {loading ? <Skeleton className="h-7 w-12" /> : (data?.alerts.length ?? 0)}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Active Alerts & Blackbox Probes */}
      {(data?.alerts.length ?? 0) > 0 && (
        <Card className="border-destructive/40 bg-destructive/5">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2 text-destructive">
              <AlertTriangle className="size-4" />
              <span>Alertes Actives ({data?.alerts.length})</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5 text-xs">
            {data?.alerts.map((alert, idx) => (
              <div key={`${alert.name}-${idx}`} className="flex items-center gap-2">
                <Badge variant={alert.severity === 'critical' ? 'destructive' : 'secondary'}>
                  {alert.severity}
                </Badge>
                <span className="font-medium">{alert.name}</span>
                <span className="text-muted-foreground">— {alert.summary}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {(data?.probes.length ?? 0) > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {data?.probes.map((probe) => (
            <Card key={probe.target}>
              <CardHeader className="pb-3 flex flex-row items-center justify-between space-y-0">
                <div>
                  <CardDescription className="text-xs">Sonde HTTP (Blackbox)</CardDescription>
                  <CardTitle className="text-sm font-medium mt-1">{probe.target}</CardTitle>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">{probe.latencyMs} ms</span>
                  <Badge variant={probe.up ? 'default' : 'destructive'}>
                    {probe.up ? 'UP' : 'DOWN'}
                  </Badge>
                </div>
              </CardHeader>
            </Card>
          ))}
        </div>
      )}

      {/* Time-Series Chart */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Activity className="size-4 text-primary" />
            <span>Ressources Node & Latence HTTP p95 ({data?.namespace ?? 'shoploc'})</span>
          </CardTitle>
          <CardDescription>
            Évolution CPU/RAM du serveur et 95e centile de latence applicative (ms).
          </CardDescription>
        </CardHeader>
        <CardContent className="h-72">
          {loading ? (
            <Skeleton className="h-full w-full" />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis yAxisId="pct" domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" />
                <YAxis yAxisId="ms" orientation="right" tick={{ fontSize: 11 }} unit="ms" />
                <Tooltip />
                <Legend />
                <Area
                  yAxisId="pct"
                  type="monotone"
                  dataKey="cpuPercent"
                  name="CPU %"
                  stroke="#2563eb"
                  fill="#2563eb"
                  fillOpacity={0.15}
                />
                <Area
                  yAxisId="pct"
                  type="monotone"
                  dataKey="memoryPercent"
                  name="RAM %"
                  stroke="#16a34a"
                  fill="#16a34a"
                  fillOpacity={0.12}
                />
                <Area
                  yAxisId="ms"
                  type="monotone"
                  dataKey="latencyP95Ms"
                  name="Latence p95 (ms)"
                  stroke="#ea580c"
                  fill="#ea580c"
                  fillOpacity={0.1}
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      {/* Microservices Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Database className="size-4 text-primary" />
            <span>État des Microservices ({data?.namespace ?? 'shoploc'})</span>
          </CardTitle>
          <CardDescription>
            Métriques RED, JVM Heap, pools PostgreSQL HikariCP et redémarrages K3s.
          </CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b text-muted-foreground text-left">
                <th className="py-2 pr-4">Service</th>
                <th className="py-2 px-3">Statut</th>
                <th className="py-2 px-3">RPS</th>
                <th className="py-2 px-3">5xx (%)</th>
                <th className="py-2 px-3">Latence p95</th>
                <th className="py-2 px-3">JVM Heap</th>
                <th className="py-2 px-3">HikariCP</th>
                <th className="py-2 pl-3">Restarts</th>
              </tr>
            </thead>
            <tbody>
              {(data?.services ?? []).map((svc) => (
                <tr key={svc.name} className="border-b last:border-0">
                  <td className="py-2.5 pr-4 font-medium">{svc.name}</td>
                  <td className="py-2.5 px-3">
                    <Badge variant={svc.up ? 'default' : 'destructive'}>
                      {svc.up ? 'UP' : 'DOWN'}
                    </Badge>
                  </td>
                  <td className="py-2.5 px-3">{svc.rps} req/s</td>
                  <td className="py-2.5 px-3">{svc.errorRate5xx}%</td>
                  <td className="py-2.5 px-3">{svc.latencyP95Ms} ms</td>
                  <td className="py-2.5 px-3">{svc.jvmHeapPercent}%</td>
                  <td className="py-2.5 px-3">
                    {svc.hikariActive} act. / {svc.hikariPending} att.
                  </td>
                  <td className="py-2.5 pl-3">{svc.restarts}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
