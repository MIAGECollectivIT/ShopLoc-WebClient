import * as React from 'react';
import {
  cancelCampaign,
  createCampaign,
  getCampaignExecutions,
  listCampaigns,
  pauseCampaign,
  previewCampaignAudience,
  resumeCampaign,
  sendCampaignNow,
} from '@/lib/api/campaigns';
import { getStores } from '@/lib/api/stores';
import { createCampaignSchema } from '@/lib/validation/campaign';
import type {
  CampaignCategory,
  CampaignChannel,
  CampaignExecution,
  CampaignRecurrenceType,
  CampaignSegmentType,
  CampaignStatus,
  PromotionalCampaign,
} from '@/types/campaign';
import type { Store } from '@/types/store';
import { HtmlCampaignEditor } from '@/components/HtmlCampaignEditor';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Copy,
  History,
  Loader2,
  Mail,
  Megaphone,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Send,
  Users,
  XCircle,
} from 'lucide-react';

const STATUS_BADGE_MAP: Record<
  CampaignStatus,
  { label: string; variant: 'default' | 'secondary' | 'outline' | 'destructive' }
> = {
  DRAFT: { label: 'Brouillon', variant: 'outline' },
  SCHEDULED: { label: 'Programmée', variant: 'secondary' },
  RUNNING: { label: 'En cours', variant: 'default' },
  SENT: { label: 'Envoyée', variant: 'default' },
  PAUSED: { label: 'Suspendue', variant: 'outline' },
  CANCELLED: { label: 'Annulée', variant: 'outline' },
  FAILED: { label: 'En erreur', variant: 'destructive' },
};

const SEGMENT_LABELS: Record<CampaignSegmentType, string> = {
  ALL_CLIENTS: 'Tous les clients actifs',
  VFP_MEMBERS: 'Membres VFP actifs (Very Faithful Person)',
  NEAR_VFP: 'Clients proches du statut VFP',
  STORE_CUSTOMERS: 'Clients ayant acheté dans un commerce',
  INACTIVE_USERS: 'Clients inactifs depuis X jours',
};

const CATEGORY_LABELS: Record<CampaignCategory, string> = {
  PROMOTION: 'Offre promotionnelle',
  SATISFACTION_SURVEY: 'Enquête de satisfaction',
  REACTIVATION: 'Réactivation',
  VFP_INFO: 'Information VFP',
  NEWSLETTER: 'Newsletter',
};

const RECURRENCE_LABELS: Record<CampaignRecurrenceType, string> = {
  NONE: 'Envoi unique',
  DAILY: 'Quotidienne',
  WEEKLY: 'Hebdomadaire',
  MONTHLY: 'Mensuelle',
};

const CHANNEL_LABELS: Record<CampaignChannel, string> = {
  EMAIL: 'E-mail HTML',
  IN_APP: 'Notification in-app',
  BOTH: 'E-mail + Notification in-app',
};

function formatCampaignError(rawError: string): string {
  const lower = rawError.toLowerCase();
  if (
    lower.includes('mailconnectexception') ||
    lower.includes('mail server connection failed') ||
    lower.includes('connection refused')
  ) {
    return "L'envoi des e-mails a échoué : le serveur SMTP était inaccessible lors de l'exécution.";
  }
  return rawError;
}

const DEFAULT_HTML_BODY = `<h2 style="color:#0f172a;margin-top:0;">Bonjour {{firstName}} !</h2>
<p style="color:#334155;line-height:1.6;">Découvrez nos dernières actualités et offres locales sur ShopLoc.</p>`;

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

  // Create form state
  const [showBuilder, setShowBuilder] = React.useState<boolean>(false);
  const [title, setTitle] = React.useState<string>('');
  const [subject, setSubject] = React.useState<string>('');
  const [htmlContent, setHtmlContent] = React.useState<string>(DEFAULT_HTML_BODY);
  const [category, setCategory] = React.useState<CampaignCategory>('PROMOTION');
  const [channel, setChannel] = React.useState<CampaignChannel>('BOTH');
  const [segmentType, setSegmentType] = React.useState<CampaignSegmentType>('ALL_CLIENTS');
  const [targetStoreUid, setTargetStoreUid] = React.useState<string>('');
  const [inactiveDays, setInactiveDays] = React.useState<string>('30');
  const [nearVfpMinPurchases, setNearVfpMinPurchases] = React.useState<string>('3');
  const [recurrenceType, setRecurrenceType] = React.useState<CampaignRecurrenceType>('NONE');
  const [sendNow, setSendNow] = React.useState<boolean>(true);
  const [scheduledAt, setScheduledAt] = React.useState<string>('');
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState<boolean>(false);

  // Audience preview
  const [estimatedRecipients, setEstimatedRecipients] = React.useState<number | null>(null);
  const [isEstimating, setIsEstimating] = React.useState<boolean>(false);

  // Action & execution history state
  const [statusFilter, setStatusFilter] = React.useState<'ALL' | CampaignStatus>('ALL');
  const [confirmSendNowOpen, setConfirmSendNowOpen] = React.useState<boolean>(false);
  const [pendingSubmitPayload, setPendingSubmitPayload] = React.useState<ReturnType<
    typeof createCampaignSchema.parse
  > | null>(null);
  const [confirmExistingSend, setConfirmExistingSend] = React.useState<PromotionalCampaign | null>(
    null
  );
  const [busyCampaignId, setBusyCampaignId] = React.useState<string | null>(null);
  const [historyCampaign, setHistoryCampaign] = React.useState<PromotionalCampaign | null>(null);
  const [executions, setExecutions] = React.useState<CampaignExecution[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = React.useState<boolean>(false);

  const filteredCampaigns = React.useMemo(() => {
    if (statusFilter === 'ALL') return campaigns;
    return campaigns.filter((c) => c.status === statusFilter);
  }, [campaigns, statusFilter]);

  const formatSegmentDetail = React.useCallback(
    (campaign: PromotionalCampaign) => {
      const base = SEGMENT_LABELS[campaign.segmentType];
      if (campaign.segmentType === 'STORE_CUSTOMERS' && campaign.targetStoreUid) {
        const storeName = stores.find((s) => s.uid === campaign.targetStoreUid)?.name;
        return storeName ? `${base} (${storeName})` : base;
      }
      if (campaign.segmentType === 'INACTIVE_USERS' && campaign.inactiveDays) {
        return `${base.replace('X', String(campaign.inactiveDays))}`;
      }
      if (campaign.segmentType === 'NEAR_VFP' && campaign.nearVfpMinPurchases) {
        return `${base} (≥ ${campaign.nearVfpMinPurchases} achats)`;
      }
      return base;
    },
    [stores]
  );

  const handleDuplicateCampaign = React.useCallback((campaign: PromotionalCampaign) => {
    setTitle(`Copie de ${campaign.title}`);
    setSubject(campaign.subject);
    setHtmlContent(campaign.htmlContent);
    setCategory(campaign.category);
    setChannel(campaign.channel);
    setSegmentType(campaign.segmentType);
    setTargetStoreUid(campaign.targetStoreUid ?? '');
    setInactiveDays(campaign.inactiveDays ? String(campaign.inactiveDays) : '30');
    setNearVfpMinPurchases(
      campaign.nearVfpMinPurchases ? String(campaign.nearVfpMinPurchases) : '3'
    );
    setRecurrenceType(campaign.recurrenceType);
    setSendNow(false);
    setScheduledAt('');
    setFieldErrors({});
    setSubmitError(null);
    setShowBuilder(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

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

  const handleEstimateAudience = React.useCallback(async () => {
    if (segmentType === 'STORE_CUSTOMERS' && !targetStoreUid) {
      setEstimatedRecipients(null);
      return;
    }
    setIsEstimating(true);
    try {
      const count = await previewCampaignAudience({
        segmentType,
        channel,
        targetStoreUid: segmentType === 'STORE_CUSTOMERS' && targetStoreUid ? targetStoreUid : null,
        inactiveDays:
          segmentType === 'INACTIVE_USERS' && inactiveDays ? Number(inactiveDays) : null,
        nearVfpMinPurchases:
          segmentType === 'NEAR_VFP' && nearVfpMinPurchases ? Number(nearVfpMinPurchases) : null,
      });
      setEstimatedRecipients(count);
    } catch {
      setEstimatedRecipients(null);
    } finally {
      setIsEstimating(false);
    }
  }, [segmentType, channel, targetStoreUid, inactiveDays, nearVfpMinPurchases]);

  React.useEffect(() => {
    if (!showBuilder) return;
    const timer = window.setTimeout(() => {
      void handleEstimateAudience();
    }, 300);
    return () => window.clearTimeout(timer);
  }, [showBuilder, handleEstimateAudience]);

  const resetForm = React.useCallback(() => {
    setTitle('');
    setSubject('');
    setHtmlContent(DEFAULT_HTML_BODY);
    setCategory('PROMOTION');
    setChannel('BOTH');
    setSegmentType('ALL_CLIENTS');
    setTargetStoreUid('');
    setInactiveDays('30');
    setNearVfpMinPurchases('3');
    setRecurrenceType('NONE');
    setSendNow(true);
    setScheduledAt('');
    setFieldErrors({});
    setSubmitError(null);
    setEstimatedRecipients(null);
  }, []);

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});
    setSubmitError(null);

    const parsed = createCampaignSchema.safeParse({
      title,
      subject,
      htmlContent,
      category,
      channel,
      segmentType,
      targetStoreUid: segmentType === 'STORE_CUSTOMERS' ? targetStoreUid : undefined,
      inactiveDays: segmentType === 'INACTIVE_USERS' ? inactiveDays : undefined,
      nearVfpMinPurchases: segmentType === 'NEAR_VFP' ? nearVfpMinPurchases : undefined,
      recurrenceType,
      scheduledAt: sendNow ? undefined : scheduledAt,
      sendNow,
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] || 'form');
        if (!nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    if (parsed.data.sendNow) {
      setPendingSubmitPayload(parsed.data);
      setConfirmSendNowOpen(true);
      return;
    }

    await executeCreateCampaign(parsed.data);
  };

  const executeCreateCampaign = async (data: ReturnType<typeof createCampaignSchema.parse>) => {
    setIsSubmitting(true);
    setConfirmSendNowOpen(false);
    try {
      const created = await createCampaign({
        title: data.title,
        subject: data.subject,
        htmlContent: data.htmlContent,
        category: data.category,
        channel: data.channel,
        segmentType: data.segmentType,
        targetStoreUid: data.targetStoreUid ?? null,
        inactiveDays: data.inactiveDays ?? null,
        nearVfpMinPurchases: data.nearVfpMinPurchases ?? null,
        recurrenceType: data.recurrenceType,
        scheduledAt: data.scheduledAt ? new Date(data.scheduledAt).toISOString() : null,
        sendNow: data.sendNow,
      });
      setCampaigns((prev) => [created, ...prev]);
      resetForm();
      setPendingSubmitPayload(null);
      setShowBuilder(false);
      showToast(
        data.sendNow
          ? `Campagne "${created.title}" envoyée à ${created.lastRecipientCount} destinataire(s).`
          : `Campagne "${created.title}" programmée avec succès.`
      );
    } catch (err: unknown) {
      setSubmitError(
        err instanceof Error ? err.message : 'Erreur lors de la création de la campagne.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCampaignAction = async (
    publicId: string,
    action: 'send-now' | 'pause' | 'resume' | 'cancel'
  ) => {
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
  };

  const handleOpenHistory = async (campaign: PromotionalCampaign) => {
    setHistoryCampaign(campaign);
    setIsLoadingHistory(true);
    try {
      const list = await getCampaignExecutions(campaign.publicId);
      setExecutions(list);
    } catch {
      setExecutions([]);
    } finally {
      setIsLoadingHistory(false);
    }
  };

  const formatDate = (iso?: string | null) => {
    if (!iso) return '—';
    return new Date(iso).toLocaleString('fr-FR', {
      dateStyle: 'short',
      timeStyle: 'short',
    });
  };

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

      {/* Header Actions */}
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
            onClick={() => setShowBuilder((prev) => !prev)}
            className="gap-1.5"
          >
            <Plus className="size-4" />
            {showBuilder ? 'Masquer le créateur' : 'Nouvelle campagne'}
          </Button>
        </div>
      </div>

      {/* Campaign Builder Form (SLE-347) */}
      {showBuilder && (
        <Card className="border-primary/25 shadow-sm">
          <form onSubmit={handleCreateSubmit} noValidate>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Megaphone className="size-4 text-primary" />
                Concevoir et planifier une campagne
              </CardTitle>
              <CardDescription>
                Rédigez votre message en HTML, ciblez un segment et choisissez un envoi immédiat,
                différé ou récurrent.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-6">
              {submitError && (
                <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
                  <AlertCircle className="size-4 shrink-0" />
                  <span>{submitError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="campaign-title">Titre interne de la campagne</Label>
                  <Input
                    id="campaign-title"
                    value={title}
                    disabled={isSubmitting}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Ex: Relance clients inactifs - Noël"
                  />
                  {fieldErrors.title && (
                    <p className="text-destructive text-xs">{fieldErrors.title}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="campaign-subject">Objet du message / Titre de notification</Label>
                  <Input
                    id="campaign-subject"
                    value={subject}
                    disabled={isSubmitting}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Ex: -15% chez vos commerçants de quartier !"
                  />
                  {fieldErrors.subject && (
                    <p className="text-destructive text-xs">{fieldErrors.subject}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label>Catégorie</Label>
                  <Select
                    value={category}
                    disabled={isSubmitting}
                    onValueChange={(v) => setCategory(v as CampaignCategory)}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue>{CATEGORY_LABELS[category]}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(CATEGORY_LABELS).map(([val, label]) => (
                        <SelectItem key={val} value={val}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label>Canal de diffusion</Label>
                  <Select
                    value={channel}
                    disabled={isSubmitting}
                    onValueChange={(v) => setChannel(v as CampaignChannel)}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue>{CHANNEL_LABELS[channel]}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(CHANNEL_LABELS).map(([val, label]) => (
                        <SelectItem key={val} value={val}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <Separator />

              {/* Targeting Segment */}
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-semibold">Ciblage d&apos;audience</h4>
                    <p className="text-xs text-muted-foreground">
                      Seuls les comptes actifs ayant accepté ce canal seront contactés.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {isEstimating ? (
                      <Badge variant="outline" className="gap-1.5 text-muted-foreground">
                        <Loader2 className="size-3 animate-spin" />
                        Calcul de l&apos;audience...
                      </Badge>
                    ) : (
                      estimatedRecipients !== null && (
                        <Badge variant="secondary" className="gap-1.5">
                          <Users className="size-3" />
                          {estimatedRecipients} destinataire(s) éligible(s)
                        </Badge>
                      )
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label>Segment cible</Label>
                    <Select
                      value={segmentType}
                      disabled={isSubmitting}
                      onValueChange={(v) => {
                        setSegmentType(v as CampaignSegmentType);
                        setEstimatedRecipients(null);
                      }}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue>{SEGMENT_LABELS[segmentType]}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(SEGMENT_LABELS).map(([val, label]) => (
                          <SelectItem key={val} value={val}>
                            {label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {segmentType === 'STORE_CUSTOMERS' && (
                    <div className="space-y-1.5">
                      <Label>Commerce partenaire</Label>
                      <Select
                        value={targetStoreUid}
                        disabled={isSubmitting}
                        onValueChange={(v) => {
                          setTargetStoreUid(v ?? '');
                          setEstimatedRecipients(null);
                        }}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Sélectionner un commerce...">
                            {stores.find((s) => s.uid === targetStoreUid)?.name ??
                              'Sélectionner un commerce...'}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          {stores.map((s) => (
                            <SelectItem key={s.uid} value={s.uid}>
                              {s.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {fieldErrors.targetStoreUid && (
                        <p className="text-destructive text-xs">{fieldErrors.targetStoreUid}</p>
                      )}
                    </div>
                  )}

                  {segmentType === 'INACTIVE_USERS' && (
                    <div className="space-y-1.5">
                      <Label htmlFor="inactive-days">Inactifs depuis (jours)</Label>
                      <Input
                        id="inactive-days"
                        type="number"
                        min={1}
                        max={365}
                        disabled={isSubmitting}
                        value={inactiveDays}
                        onChange={(e) => setInactiveDays(e.target.value)}
                      />
                      {fieldErrors.inactiveDays && (
                        <p className="text-destructive text-xs">{fieldErrors.inactiveDays}</p>
                      )}
                    </div>
                  )}

                  {segmentType === 'NEAR_VFP' && (
                    <div className="space-y-1.5">
                      <Label htmlFor="near-vfp-purchases">
                        Minimum d&apos;achats récents (sur 10 requis)
                      </Label>
                      <Input
                        id="near-vfp-purchases"
                        type="number"
                        min={1}
                        max={9}
                        disabled={isSubmitting}
                        value={nearVfpMinPurchases}
                        onChange={(e) => setNearVfpMinPurchases(e.target.value)}
                      />
                      {fieldErrors.nearVfpMinPurchases && (
                        <p className="text-destructive text-xs">
                          {fieldErrors.nearVfpMinPurchases}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <Separator />

              {/* HTML Editor */}
              <div className="space-y-2">
                <Label>Contenu HTML du message</Label>
                <HtmlCampaignEditor
                  value={htmlContent}
                  onChange={setHtmlContent}
                  emailSubject={subject}
                  disabled={isSubmitting}
                  error={fieldErrors.htmlContent}
                />
              </div>

              <Separator />

              {/* Scheduling & Recurrence */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
                <div className="flex items-center justify-between gap-3 rounded-xl border p-3">
                  <div>
                    <p className="text-sm font-medium">Envoyer immédiatement</p>
                    <p className="text-xs text-muted-foreground">
                      Déclenche l&apos;expédition dès la validation.
                    </p>
                  </div>
                  <Switch
                    aria-label="Envoyer immédiatement"
                    checked={sendNow}
                    disabled={isSubmitting}
                    onCheckedChange={setSendNow}
                  />
                </div>

                {!sendNow && (
                  <div className="space-y-1.5">
                    <Label htmlFor="scheduled-at">Date et heure d&apos;envoi</Label>
                    <Input
                      id="scheduled-at"
                      type="datetime-local"
                      disabled={isSubmitting}
                      value={scheduledAt}
                      onChange={(e) => setScheduledAt(e.target.value)}
                    />
                    {fieldErrors.scheduledAt && (
                      <p className="text-destructive text-xs">{fieldErrors.scheduledAt}</p>
                    )}
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label>Récurrence</Label>
                  <Select
                    value={recurrenceType}
                    disabled={isSubmitting}
                    onValueChange={(v) => setRecurrenceType(v as CampaignRecurrenceType)}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue>{RECURRENCE_LABELS[recurrenceType]}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(RECURRENCE_LABELS).map(([val, label]) => (
                        <SelectItem key={val} value={val}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>

            <CardFooter className="flex justify-end gap-2 border-t pt-4">
              <Button
                type="button"
                variant="outline"
                disabled={isSubmitting}
                onClick={() => {
                  resetForm();
                  setShowBuilder(false);
                }}
              >
                Annuler
              </Button>
              <Button type="submit" disabled={isSubmitting} className="gap-1.5">
                {isSubmitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Traitement...
                  </>
                ) : sendNow ? (
                  <>
                    <Send className="size-4" />
                    Créer et envoyer
                  </>
                ) : (
                  <>
                    <CalendarClock className="size-4" />
                    Programmer la campagne
                  </>
                )}
              </Button>
            </CardFooter>
          </form>
        </Card>
      )}

      {/* Status Filter Pills */}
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

      {/* Campaign History List (SLE-348) */}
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
              <Button type="button" onClick={() => setShowBuilder(true)} className="gap-1.5">
                <Plus className="size-4" />
                Créer une campagne
              </Button>
            </EmptyContent>
          )}
        </Empty>
      ) : (
        <div className="space-y-4">
          {filteredCampaigns.map((campaign) => {
            const statusInfo = STATUS_BADGE_MAP[campaign.status] ?? {
              label: campaign.status,
              variant: 'outline' as const,
            };
            const isBusy = busyCampaignId === campaign.publicId;

            return (
              <Card key={campaign.publicId}>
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
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleDuplicateCampaign(campaign)}
                      >
                        <Copy className="size-3.5 mr-1" />
                        Dupliquer
                      </Button>

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => void handleOpenHistory(campaign)}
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
                          onClick={() => setConfirmExistingSend(campaign)}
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
                          onClick={() => void handleCampaignAction(campaign.publicId, 'pause')}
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
                          onClick={() => void handleCampaignAction(campaign.publicId, 'resume')}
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
                          onClick={() => void handleCampaignAction(campaign.publicId, 'cancel')}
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
                      {formatSegmentDetail(campaign)}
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
                      {formatDate(campaign.nextRunAt || campaign.lastRunAt || campaign.scheduledAt)}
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
          })}
        </div>
      )}

      {/* Execution History Dialog */}
      <Dialog
        open={Boolean(historyCampaign)}
        onOpenChange={(open) => {
          if (!open) setHistoryCampaign(null);
        }}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Historique d&apos;expédition</DialogTitle>
            <DialogDescription>{historyCampaign?.title}</DialogDescription>
          </DialogHeader>

          {isLoadingHistory ? (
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
                        <p className="font-medium text-foreground">{formatDate(ex.executedAt)}</p>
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

      {/* Confirm Immediate Broadcast Dialog */}
      <Dialog open={confirmSendNowOpen} onOpenChange={setConfirmSendNowOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Confirmer l&apos;envoi immédiat</DialogTitle>
            <DialogDescription>
              Cette action va diffuser immédiatement la campagne auprès des clients éligibles.
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-lg border bg-muted/40 p-3 text-xs space-y-1">
            <p>
              <span className="text-muted-foreground">Campagne :</span>{' '}
              <span className="font-semibold">{pendingSubmitPayload?.title}</span>
            </p>
            <p>
              <span className="text-muted-foreground">Segment :</span>{' '}
              <span className="font-medium">
                {pendingSubmitPayload ? SEGMENT_LABELS[pendingSubmitPayload.segmentType] : ''}
              </span>
            </p>
            <p>
              <span className="text-muted-foreground">Canal :</span>{' '}
              <span className="font-medium">
                {pendingSubmitPayload ? CHANNEL_LABELS[pendingSubmitPayload.channel] : ''}
              </span>
            </p>
            {estimatedRecipients !== null && (
              <p>
                <span className="text-muted-foreground">Destinataires estimés :</span>{' '}
                <span className="font-semibold text-foreground">{estimatedRecipients}</span>
              </p>
            )}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={() => setConfirmSendNowOpen(false)}
            >
              Annuler
            </Button>
            <Button
              type="button"
              disabled={isSubmitting}
              onClick={() => {
                if (pendingSubmitPayload) {
                  void executeCreateCampaign(pendingSubmitPayload);
                }
              }}
              className="gap-1.5"
            >
              <Send className="size-3.5" />
              Confirmer l&apos;envoi
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirm Send Existing Campaign Dialog */}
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
              {confirmExistingSend ? formatSegmentDetail(confirmExistingSend) : ''}.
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
