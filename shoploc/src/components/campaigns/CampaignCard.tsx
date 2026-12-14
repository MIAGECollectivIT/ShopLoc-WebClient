import type { PromotionalCampaign } from '@/types/campaign';
import type { Store } from '@/types/store';
import {
  CATEGORY_LABELS,
  CHANNEL_LABELS,
  RECURRENCE_LABELS,
  STATUS_BADGE_MAP,
  formatCampaignDate,
  formatCampaignError,
  formatSegmentDetail,
} from './campaignLabels';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { AlertCircle, Copy, History, Mail, Pause, Play, Send, XCircle } from 'lucide-react';

export interface CampaignCardProps {
  campaign: PromotionalCampaign;
  stores: Store[];
  isBusy: boolean;
  onDuplicate: (campaign: PromotionalCampaign) => void;
  onOpenHistory: (campaign: PromotionalCampaign) => void;
  onRequestSendNow: (campaign: PromotionalCampaign) => void;
  onAction: (publicId: string, action: 'pause' | 'resume' | 'cancel') => void;
}

export function CampaignCard({
  campaign,
  stores,
  isBusy,
  onDuplicate,
  onOpenHistory,
  onRequestSendNow,
  onAction,
}: CampaignCardProps) {
  const statusInfo = STATUS_BADGE_MAP[campaign.status] ?? {
    label: campaign.status,
    variant: 'outline' as const,
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <CardTitle className="text-base">{campaign.title}</CardTitle>
              <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>
              <Badge variant="outline" className="text-[11px]">
                {CATEGORY_LABELS[campaign.category]}
              </Badge>
              {campaign.recurrenceType !== 'NONE' && (
                <Badge variant="outline" className="text-[11px]">
                  {RECURRENCE_LABELS[campaign.recurrenceType]}
                </Badge>
              )}
            </div>
            <CardDescription>{campaign.subject}</CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Button type="button" variant="outline" size="sm" onClick={() => onDuplicate(campaign)}>
              <Copy className="size-3.5 mr-1" />
              Dupliquer
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenHistory(campaign)}
            >
              <History className="size-3.5 mr-1" />
              Historique
            </Button>

            {(campaign.status === 'SCHEDULED' || campaign.status === 'FAILED') && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isBusy}
                onClick={() => onRequestSendNow(campaign)}
              >
                <Send className="size-3.5 mr-1" />
                Envoyer
              </Button>
            )}

            {campaign.status === 'SCHEDULED' && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isBusy}
                onClick={() => onAction(campaign.publicId, 'pause')}
              >
                <Pause className="size-3.5 mr-1" />
                Suspendre
              </Button>
            )}

            {campaign.status === 'PAUSED' && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isBusy}
                onClick={() => onAction(campaign.publicId, 'resume')}
              >
                <Play className="size-3.5 mr-1" />
                Réactiver
              </Button>
            )}

            {(campaign.status === 'SCHEDULED' || campaign.status === 'PAUSED') && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isBusy}
                onClick={() => onAction(campaign.publicId, 'cancel')}
                className="text-destructive hover:text-destructive"
              >
                <XCircle className="size-3.5 mr-1" />
                Annuler
              </Button>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="rounded-lg bg-muted/40 p-2.5">
          <span className="text-muted-foreground block">Segment</span>
          <span className="font-medium text-foreground">
            {formatSegmentDetail(campaign, stores)}
          </span>
        </div>
        <div className="rounded-lg bg-muted/40 p-2.5">
          <span className="text-muted-foreground block">Canal</span>
          <span className="font-medium text-foreground inline-flex items-center gap-1">
            <Mail className="size-3" />
            {CHANNEL_LABELS[campaign.channel]}
          </span>
        </div>
        <div className="rounded-lg bg-muted/40 p-2.5">
          <span className="text-muted-foreground block">Destinataires touchés</span>
          <span className="font-medium text-foreground">
            {campaign.totalRecipientsReached} (dernier : {campaign.lastRecipientCount})
          </span>
        </div>
        <div className="rounded-lg bg-muted/40 p-2.5">
          <span className="text-muted-foreground block">
            {campaign.nextRunAt ? 'Prochain envoi' : 'Dernier envoi'}
          </span>
          <span className="font-medium text-foreground">
            {formatCampaignDate(campaign.nextRunAt || campaign.lastRunAt || campaign.scheduledAt)}
          </span>
        </div>
      </CardContent>

      {campaign.status === 'FAILED' && campaign.lastError && (
        <CardFooter className="pt-2">
          <div className="flex w-full items-center gap-2 rounded-lg border border-destructive/25 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            <AlertCircle className="size-4 shrink-0" />
            <span>{formatCampaignError(campaign.lastError)}</span>
          </div>
        </CardFooter>
      )}
    </Card>
  );
}
