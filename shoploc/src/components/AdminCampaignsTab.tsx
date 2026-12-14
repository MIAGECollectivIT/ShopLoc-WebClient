import * as React from 'react';
import {
  cancelCampaign,
  getCampaignExecutions,
  listCampaigns,
  pauseCampaign,
  resumeCampaign,
  sendCampaignNow,
} from '@/lib/api/campaigns';
import { getStores } from '@/lib/api/stores';
import type { CampaignExecution, CampaignStatus, PromotionalCampaign } from '@/types/campaign';
import type { Store } from '@/types/store';
import {
  CampaignBuilderCard,
  EMPTY_CAMPAIGN_DRAFT,
  type CampaignDraft,
} from '@/components/campaigns/CampaignBuilderCard';
import { CampaignCard } from '@/components/campaigns/CampaignCard';
import { CampaignExecutionHistoryDialog } from '@/components/campaigns/CampaignExecutionHistoryDialog';
import { formatSegmentDetail } from '@/components/campaigns/campaignLabels';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { AlertCircle, CheckCircle2, Megaphone, Plus, RefreshCw, Send } from 'lucide-react';

export function AdminCampaignsTabSkeleton() {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-9 w-44" />
      </div>
      {[1, 2, 3].map((idx) => (
        <Card key={idx}>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-4">
              <Skeleton className="h-5 w-56" />
              <Skeleton className="h-5 w-24 rounded-full" />
            </div>
            <Skeleton className="h-4 w-80 mt-2" />
          </CardHeader>
          <CardContent className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

interface AdminCampaignsTabProps {
  initialCampaigns?: PromotionalCampaign[];
}

export function AdminCampaignsTab({ initialCampaigns }: AdminCampaignsTabProps) {
  const [campaigns, setCampaigns] = React.useState<PromotionalCampaign[]>(initialCampaigns ?? []);
  const [stores, setStores] = React.useState<Store[]>([]);
  const [isLoading, setIsLoading] = React.useState<boolean>(!initialCampaigns);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [toastMessage, setToastMessage] = React.useState<string | null>(null);

  const [showBuilder, setShowBuilder] = React.useState<boolean>(false);
  const [builderDraft, setBuilderDraft] = React.useState<CampaignDraft>(EMPTY_CAMPAIGN_DRAFT);
  const [statusFilter, setStatusFilter] = React.useState<'ALL' | CampaignStatus>('ALL');
  const [confirmExistingSend, setConfirmExistingSend] = React.useState<PromotionalCampaign | null>(
    null
  );
  const [busyCampaignId, setBusyCampaignId] = React.useState<string | null>(null);
  const [historyCampaign, setHistoryCampaign] = React.useState<PromotionalCampaign | null>(null);
  const [executions, setExecutions] = React.useState<CampaignExecution[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = React.useState<boolean>(false);

  const showToast = React.useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((cur) => (cur === msg ? null : cur));
    }, 4000);
  }, []);

  const loadData = React.useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [campaignList, storeList] = await Promise.all([
        listCampaigns(),
        getStores(false).catch(() => [] as Store[]),
      ]);
      setCampaigns(campaignList);
      setStores(storeList);
    } catch (err: unknown) {
      setLoadError(
        err instanceof Error ? err.message : 'Impossible de charger les campagnes promotionnelles.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    if (!initialCampaigns) {
      void loadData();
    } else {
      void getStores(false)
        .then(setStores)
        .catch(() => {});
    }
  }, [initialCampaigns, loadData]);

  const filteredCampaigns = React.useMemo(() => {
    if (statusFilter === 'ALL') return campaigns;
    return campaigns.filter((c) => c.status === statusFilter);
  }, [campaigns, statusFilter]);

  const handleDuplicateCampaign = React.useCallback((campaign: PromotionalCampaign) => {
    setBuilderDraft({
      title: `Copie de ${campaign.title}`,
      subject: campaign.subject,
      htmlContent: campaign.htmlContent,
      category: campaign.category,
      channel: campaign.channel,
      segmentType: campaign.segmentType,
      targetStoreUid: campaign.targetStoreUid ?? '',
      inactiveDays: campaign.inactiveDays ? String(campaign.inactiveDays) : '30',
      nearVfpMinPurchases: campaign.nearVfpMinPurchases
        ? String(campaign.nearVfpMinPurchases)
        : '3',
      recurrenceType: campaign.recurrenceType,
      sendNow: false,
      scheduledAt: '',
    });
    setShowBuilder(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleCampaignAction = React.useCallback(
    async (publicId: string, action: 'send-now' | 'pause' | 'resume' | 'cancel') => {
      setBusyCampaignId(publicId);
      try {
        let updated: PromotionalCampaign;
        if (action === 'send-now') {
          updated = await sendCampaignNow(publicId);
          showToast(`Campagne envoyée (${updated.lastRecipientCount} destinataire(s)).`);
        } else if (action === 'pause') {
          updated = await pauseCampaign(publicId);
          showToast('Campagne suspendue.');
        } else if (action === 'resume') {
          updated = await resumeCampaign(publicId);
          showToast('Campagne réactivée.');
        } else {
          updated = await cancelCampaign(publicId);
          showToast('Campagne annulée.');
        }
        setCampaigns((prev) => prev.map((c) => (c.publicId === publicId ? updated : c)));
      } catch (err: unknown) {
        showToast(err instanceof Error ? err.message : "Impossible d'effectuer cette action.");
      } finally {
        setBusyCampaignId(null);
      }
    },
    [showToast]
  );

  const handleOpenHistory = React.useCallback(async (campaign: PromotionalCampaign) => {
    setHistoryCampaign(campaign);
    setIsLoadingHistory(true);
    try {
      setExecutions(await getCampaignExecutions(campaign.publicId));
    } catch {
      setExecutions([]);
    } finally {
      setIsLoadingHistory(false);
    }
  }, []);

  if (isLoading) {
    return <AdminCampaignsTabSkeleton />;
  }

  return (
    <div className="space-y-6">
      {toastMessage && (
        <div
          role="status"
          className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="size-4 shrink-0" />
            <span>{toastMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="text-xs underline opacity-80 hover:opacity-100"
          >
            Fermer
          </button>
        </div>
      )}

      {loadError && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          <div className="flex items-center gap-2">
            <AlertCircle className="size-4 shrink-0" />
            <span>{loadError}</span>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={() => void loadData()}>
            <RefreshCw className="size-3.5 mr-1.5" />
            Réessayer
          </Button>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-foreground">
            Campagnes promotionnelles &amp; communications
          </h3>
          <p className="text-xs text-muted-foreground">
            Concevez des e-mails HTML ou notifications in-app ciblés (VFP, réactivation, enquêtes,
            commerces).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => void loadData()}>
            <RefreshCw className="size-3.5 mr-1.5" />
            Actualiser
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => {
              if (!showBuilder) {
                setBuilderDraft(EMPTY_CAMPAIGN_DRAFT);
              }
              setShowBuilder((prev) => !prev);
            }}
            className="gap-1.5"
          >
            <Plus className="size-4" />
            {showBuilder ? 'Masquer le créateur' : 'Nouvelle campagne'}
          </Button>
        </div>
      </div>

      {showBuilder && (
        <CampaignBuilderCard
          stores={stores}
          initialDraft={builderDraft}
          onCreated={(created, wasSentNow) => {
            setCampaigns((prev) => [created, ...prev]);
            setShowBuilder(false);
            setBuilderDraft(EMPTY_CAMPAIGN_DRAFT);
            showToast(
              wasSentNow
                ? `Campagne "${created.title}" envoyée à ${created.lastRecipientCount} destinataire(s).`
                : `Campagne "${created.title}" programmée avec succès.`
            );
          }}
          onCancel={() => {
            setBuilderDraft(EMPTY_CAMPAIGN_DRAFT);
            setShowBuilder(false);
          }}
        />
      )}

      {campaigns.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { key: 'ALL', label: `Toutes (${campaigns.length})` },
              { key: 'SCHEDULED', label: 'Programmées' },
              { key: 'SENT', label: 'Envoyées' },
              { key: 'PAUSED', label: 'Suspendues' },
              { key: 'FAILED', label: 'En erreur' },
            ] as const
          ).map((tab) => (
            <Button
              key={tab.key}
              type="button"
              size="sm"
              variant={statusFilter === tab.key ? 'secondary' : 'ghost'}
              onClick={() => setStatusFilter(tab.key)}
              className="h-8 text-xs"
            >
              {tab.label}
            </Button>
          ))}
        </div>
      )}

      {filteredCampaigns.length === 0 ? (
        <Empty className="border rounded-xl py-12">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Megaphone className="size-6" />
            </EmptyMedia>
            <EmptyTitle>
              {campaigns.length === 0
                ? 'Aucune campagne promotionnelle'
                : 'Aucune campagne pour ce statut'}
            </EmptyTitle>
            <EmptyDescription>
              {campaigns.length === 0
                ? 'Créez votre première campagne HTML ciblée (promo, réactivation, enquête de satisfaction) pour engager vos utilisateurs.'
                : 'Modifiez le filtre ci-dessus ou créez une nouvelle campagne.'}
            </EmptyDescription>
          </EmptyHeader>
          {campaigns.length === 0 && (
            <EmptyContent>
              <Button
                type="button"
                onClick={() => {
                  setBuilderDraft(EMPTY_CAMPAIGN_DRAFT);
                  setShowBuilder(true);
                }}
                className="gap-1.5"
              >
                <Plus className="size-4" />
                Créer une campagne
              </Button>
            </EmptyContent>
          )}
        </Empty>
      ) : (
        <div className="space-y-4">
          {filteredCampaigns.map((campaign) => (
            <CampaignCard
              key={campaign.publicId}
              campaign={campaign}
              stores={stores}
              isBusy={busyCampaignId === campaign.publicId}
              onDuplicate={handleDuplicateCampaign}
              onOpenHistory={(c) => void handleOpenHistory(c)}
              onRequestSendNow={setConfirmExistingSend}
              onAction={(id, action) => void handleCampaignAction(id, action)}
            />
          ))}
        </div>
      )}

      <CampaignExecutionHistoryDialog
        campaign={historyCampaign}
        executions={executions}
        isLoading={isLoadingHistory}
        onClose={() => setHistoryCampaign(null)}
      />

      <Dialog
        open={Boolean(confirmExistingSend)}
        onOpenChange={(open) => {
          if (!open) setConfirmExistingSend(null);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Déclencher l&apos;envoi maintenant ?</DialogTitle>
            <DialogDescription>
              La campagne « {confirmExistingSend?.title} » sera envoyée immédiatement au segment{' '}
              {confirmExistingSend ? formatSegmentDetail(confirmExistingSend, stores) : ''}.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setConfirmExistingSend(null)}>
              Annuler
            </Button>
            <Button
              type="button"
              onClick={() => {
                if (confirmExistingSend) {
                  const id = confirmExistingSend.publicId;
                  setConfirmExistingSend(null);
                  void handleCampaignAction(id, 'send-now');
                }
              }}
              className="gap-1.5"
            >
              <Send className="size-3.5" />
              Envoyer maintenant
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
