import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface LoadErrorStateProps {
  title?: string;
  description?: string;
  onRetry?: () => void;
  retryLabel?: string;
  compact?: boolean;
  className?: string;
}

/**
 * État de repli neutre affiché lorsqu'un chargement de données échoue.
 * Le détail précis de l'erreur est communiqué via `toast.error(...)`, tandis que ce composant
 * empêche un faux état vide / faux 0 € et fournit un point d'action « Réessayer » persistant.
 */
export function LoadErrorState({
  title = 'Impossible de charger les données',
  description = 'Le détail de l’erreur a été affiché en notification. Vous pouvez relancer le chargement.',
  onRetry,
  retryLabel = 'Réessayer',
  compact = false,
  className,
}: LoadErrorStateProps) {
  if (compact) {
    return (
      <div
        className={cn(
          'flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-dashed border-border bg-muted/20 p-4',
          className
        )}
      >
        <div className="flex items-start gap-2.5 min-w-0">
          <AlertCircle
            className="size-4 shrink-0 text-muted-foreground mt-0.5"
            aria-hidden="true"
          />
          <div className="space-y-0.5 min-w-0">
            <p className="text-sm font-medium text-foreground">{title}</p>
            {description && <p className="text-xs text-muted-foreground">{description}</p>}
          </div>
        </div>
        {onRetry && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onRetry}
            className="shrink-0 gap-1.5 text-xs cursor-pointer"
          >
            <RefreshCw className="size-3.5" />
            <span>{retryLabel}</span>
          </Button>
        )}
      </div>
    );
  }

  return (
    <div
      className={cn(
        'p-8 text-center bg-card border border-dashed border-border rounded-xl space-y-3',
        className
      )}
    >
      <div className="mx-auto size-11 rounded-full bg-muted flex items-center justify-center text-muted-foreground">
        <AlertCircle className="size-5" aria-hidden="true" />
      </div>
      <div className="space-y-1">
        <p className="text-sm font-semibold text-foreground">{title}</p>
        {description && (
          <p className="text-xs text-muted-foreground max-w-md mx-auto">{description}</p>
        )}
      </div>
      {onRetry && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onRetry}
          className="gap-1.5 text-xs cursor-pointer"
        >
          <RefreshCw className="size-3.5" />
          <span>{retryLabel}</span>
        </Button>
      )}
    </div>
  );
}
