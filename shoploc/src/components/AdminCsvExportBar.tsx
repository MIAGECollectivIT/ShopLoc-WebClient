import * as React from 'react';
import { Download, FileSpreadsheet, AlertCircle, CheckCircle2 } from 'lucide-react';
import {
  downloadAdminCsvExport,
  type CsvExportType,
  type CsvSeparator,
} from '@/lib/api/observability';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

interface AdminCsvExportBarProps {
  defaultFrom: string;
  defaultTo: string;
}

export function AdminCsvExportBar({ defaultFrom, defaultTo }: AdminCsvExportBarProps) {
  const [exportType, setExportType] = React.useState<CsvExportType>('SALES');
  const [from, setFrom] = React.useState(defaultFrom);
  const [to, setTo] = React.useState(defaultTo);
  const [separator, setSeparator] = React.useState<CsvSeparator>(';');
  const [exporting, setExporting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);

  React.useEffect(() => {
    setFrom(defaultFrom);
  }, [defaultFrom]);

  React.useEffect(() => {
    setTo(defaultTo);
  }, [defaultTo]);

  const handleExport = async () => {
    setExporting(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const filename = await downloadAdminCsvExport({ type: exportType, from, to, separator });
      setSuccessMsg(`Export téléchargé : ${filename}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur lors de l'export CSV.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <FileSpreadsheet className="size-4 text-primary" />
          <span>Export CSV (UTF-8) — Synthèse d&apos;audit</span>
        </CardTitle>
        <CardDescription className="text-xs">
          Téléchargez la synthèse des ventes, les ventes par commerce et par jour, les transactions
          brutes (1 ligne par commerce) ou les données usagers anonymisées sur la période
          sélectionnée.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1">
              <label htmlFor="csv-type" className="text-xs font-medium text-muted-foreground">
                Type d&apos;export
              </label>
              <select
                id="csv-type"
                value={exportType}
                onChange={(e) => setExportType(e.target.value as CsvExportType)}
                className="h-9 rounded-md border border-input bg-background px-3 text-xs min-w-[210px]"
              >
                <option value="SALES">Données de ventes</option>
                <option value="SHOPS">Données commerçants (par jour & boutique)</option>
                <option value="TRANSACTIONS">Transactions brutes (1 ligne / commerce)</option>
                <option value="USERS">Données usagers (anonymisées)</option>
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="csv-from" className="text-xs font-medium text-muted-foreground">
                Du
              </label>
              <input
                id="csv-from"
                type="date"
                value={from}
                max={to}
                onChange={(e) => setFrom(e.target.value)}
                className="h-9 rounded-md border border-input bg-background px-3 text-xs"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="csv-to" className="text-xs font-medium text-muted-foreground">
                Au
              </label>
              <input
                id="csv-to"
                type="date"
                value={to}
                min={from}
                onChange={(e) => setTo(e.target.value)}
                className="h-9 rounded-md border border-input bg-background px-3 text-xs"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="csv-sep" className="text-xs font-medium text-muted-foreground">
                Séparateur
              </label>
              <select
                id="csv-sep"
                value={separator}
                onChange={(e) => setSeparator(e.target.value as CsvSeparator)}
                className="h-9 rounded-md border border-input bg-background px-3 text-xs"
              >
                <option value=";">Point-virgule (;) — Excel FR</option>
                <option value=",">Virgule (,) — Standard</option>
              </select>
            </div>
          </div>

          <Button onClick={() => void handleExport()} disabled={exporting} size="sm">
            <Download className="size-3.5 mr-1.5" />
            {exporting ? 'Export en cours...' : 'Télécharger CSV'}
          </Button>
        </div>

        {error && (
          <p className="text-xs text-destructive flex items-center gap-1.5">
            <AlertCircle className="size-3.5 shrink-0" />
            <span>{error}</span>
          </p>
        )}

        {successMsg && (
          <p className="text-xs text-emerald-600 flex items-center gap-1.5">
            <CheckCircle2 className="size-3.5 shrink-0" />
            <span>{successMsg}</span>
          </p>
        )}
      </CardContent>
    </Card>
  );
}
