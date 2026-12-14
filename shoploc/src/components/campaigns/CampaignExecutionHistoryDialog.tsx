import type { CampaignExecution, PromotionalCampaign } from '@/types/campaign';
import { formatCampaignDate, formatCampaignError } from './campaignLabels';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { AlertCircle } from 'lucide-react';

export interface CampaignExecutionHistoryDialogProps {
  campaign: PromotionalCampaign | null;
  executions: CampaignExecution[];
  isLoading: boolean;
  onClose: () => void;
}

export function CampaignExecutionHistoryDialog({
  campaign,
  executions,
  isLoading,
  onClose,
}: CampaignExecutionHistoryDialogProps) {
  return (
    <Dialog
      open={Boolean(campaign)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Historique d&apos;expédition</DialogTitle>
          <DialogDescription>{campaign?.title}</DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="space-y-2 py-4">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : executions.length === 0 ? (
          <p className="text-sm text-muted-foreground py-4 text-center">
            Aucune exécution enregistrée pour le moment.
          </p>
        ) : (
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {executions.map((ex) => {
              const execBadge =
                ex.status === 'FAILED'
                  ? { label: 'En erreur', variant: 'destructive' as const }
                  : ex.status === 'PARTIAL'
                    ? { label: 'Partielle', variant: 'outline' as const }
                    : { label: 'Réussie', variant: 'secondary' as const };
              return (
                <div key={ex.publicId} className="space-y-1.5 rounded-lg border p-3 text-xs">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="font-medium text-foreground">
                        {formatCampaignDate(ex.executedAt)}
                      </p>
                      <p className="text-muted-foreground">
                        {ex.emailsSent} e-mail(s) · {ex.inAppSent} notif(s) in-app ·{' '}
                        {ex.failureCount} échec(s)
                      </p>
                    </div>
                    <Badge variant={execBadge.variant}>
                      {execBadge.label} ({ex.recipientCount})
                    </Badge>
                  </div>
                  {ex.errorMessage && (
                    <p className="text-destructive flex items-center gap-1.5 pt-1">
                      <AlertCircle className="size-3.5 shrink-0" />
                      <span>{formatCampaignError(ex.errorMessage)}</span>
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
