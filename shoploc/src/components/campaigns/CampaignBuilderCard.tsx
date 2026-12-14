import * as React from 'react';
import { createCampaign, previewCampaignAudience } from '@/lib/api/campaigns';
import { createCampaignSchema } from '@/lib/validation/campaign';
import type {
  CampaignCategory,
  CampaignChannel,
  CampaignRecurrenceType,
  CampaignSegmentType,
  PromotionalCampaign,
} from '@/types/campaign';
import type { Store } from '@/types/store';
import {
  CATEGORY_LABELS,
  CHANNEL_LABELS,
  RECURRENCE_LABELS,
  SEGMENT_LABELS,
} from './campaignLabels';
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
import { Switch } from '@/components/ui/switch';
import { AlertCircle, CalendarClock, Loader2, Megaphone, Send, Users } from 'lucide-react';

export const DEFAULT_CAMPAIGN_HTML = `<h2 style="color:#0f172a;margin-top:0;">Bonjour {{firstName}} !</h2>
<p style="color:#334155;line-height:1.6;">Découvrez nos dernières actualités et offres locales sur ShopLoc.</p>`;

export interface CampaignDraft {
  title: string;
  subject: string;
  htmlContent: string;
  category: CampaignCategory;
  channel: CampaignChannel;
  segmentType: CampaignSegmentType;
  targetStoreUid: string;
  inactiveDays: string;
  nearVfpMinPurchases: string;
  recurrenceType: CampaignRecurrenceType;
  sendNow: boolean;
  scheduledAt: string;
}

export const EMPTY_CAMPAIGN_DRAFT: CampaignDraft = {
  title: '',
  subject: '',
  htmlContent: DEFAULT_CAMPAIGN_HTML,
  category: 'PROMOTION',
  channel: 'BOTH',
  segmentType: 'ALL_CLIENTS',
  targetStoreUid: '',
  inactiveDays: '30',
  nearVfpMinPurchases: '3',
  recurrenceType: 'NONE',
  sendNow: true,
  scheduledAt: '',
};

export interface CampaignBuilderCardProps {
  stores: Store[];
  initialDraft: CampaignDraft;
  onCreated: (campaign: PromotionalCampaign, wasSentNow: boolean) => void;
  onCancel: () => void;
}

export function CampaignBuilderCard({
  stores,
  initialDraft,
  onCreated,
  onCancel,
}: CampaignBuilderCardProps) {
  const [draft, setDraft] = React.useState<CampaignDraft>(initialDraft);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState<boolean>(false);
  const [estimatedRecipients, setEstimatedRecipients] = React.useState<number | null>(null);
  const [isEstimating, setIsEstimating] = React.useState<boolean>(false);
  const [confirmOpen, setConfirmOpen] = React.useState<boolean>(false);
  const [pendingPayload, setPendingPayload] = React.useState<ReturnType<
    typeof createCampaignSchema.parse
  > | null>(null);

  React.useEffect(() => {
    setDraft(initialDraft);
    setFieldErrors({});
    setSubmitError(null);
  }, [initialDraft]);

  const updateField = <K extends keyof CampaignDraft>(key: K, value: CampaignDraft[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  React.useEffect(() => {
    if (draft.segmentType === 'STORE_CUSTOMERS' && !draft.targetStoreUid) {
      setEstimatedRecipients(null);
      return;
    }
    const timer = window.setTimeout(async () => {
      setIsEstimating(true);
      try {
        const count = await previewCampaignAudience({
          segmentType: draft.segmentType,
          channel: draft.channel,
          targetStoreUid:
            draft.segmentType === 'STORE_CUSTOMERS' && draft.targetStoreUid
              ? draft.targetStoreUid
              : null,
          inactiveDays:
            draft.segmentType === 'INACTIVE_USERS' && draft.inactiveDays
              ? Number(draft.inactiveDays)
              : null,
          nearVfpMinPurchases:
            draft.segmentType === 'NEAR_VFP' && draft.nearVfpMinPurchases
              ? Number(draft.nearVfpMinPurchases)
              : null,
        });
        setEstimatedRecipients(count);
      } catch {
        setEstimatedRecipients(null);
      } finally {
        setIsEstimating(false);
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [
    draft.segmentType,
    draft.channel,
    draft.targetStoreUid,
    draft.inactiveDays,
    draft.nearVfpMinPurchases,
  ]);

  const executeCreate = async (data: ReturnType<typeof createCampaignSchema.parse>) => {
    setIsSubmitting(true);
    setConfirmOpen(false);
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
      setPendingPayload(null);
      onCreated(created, data.sendNow);
    } catch (err: unknown) {
      setSubmitError(
        err instanceof Error ? err.message : 'Erreur lors de la création de la campagne.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});
    setSubmitError(null);

    const parsed = createCampaignSchema.safeParse({
      ...draft,
      targetStoreUid: draft.segmentType === 'STORE_CUSTOMERS' ? draft.targetStoreUid : undefined,
      inactiveDays: draft.segmentType === 'INACTIVE_USERS' ? draft.inactiveDays : undefined,
      nearVfpMinPurchases: draft.segmentType === 'NEAR_VFP' ? draft.nearVfpMinPurchases : undefined,
      scheduledAt: draft.sendNow ? undefined : draft.scheduledAt,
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
      setPendingPayload(parsed.data);
      setConfirmOpen(true);
      return;
    }

    await executeCreate(parsed.data);
  };

  return (
    <>
      <Card className="border-primary/25 shadow-sm">
        <form onSubmit={handleSubmit} noValidate>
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
                  value={draft.title}
                  disabled={isSubmitting}
                  onChange={(e) => updateField('title', e.target.value)}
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
                  value={draft.subject}
                  disabled={isSubmitting}
                  onChange={(e) => updateField('subject', e.target.value)}
                  placeholder="Ex: -15% chez vos commerçants de quartier !"
                />
                {fieldErrors.subject && (
                  <p className="text-destructive text-xs">{fieldErrors.subject}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label>Catégorie</Label>
                <Select
                  value={draft.category}
                  disabled={isSubmitting}
                  onValueChange={(v) => updateField('category', v as CampaignCategory)}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue>{CATEGORY_LABELS[draft.category]}</SelectValue>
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
                  value={draft.channel}
                  disabled={isSubmitting}
                  onValueChange={(v) => updateField('channel', v as CampaignChannel)}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue>{CHANNEL_LABELS[draft.channel]}</SelectValue>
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
                    value={draft.segmentType}
                    disabled={isSubmitting}
                    onValueChange={(v) => {
                      updateField('segmentType', v as CampaignSegmentType);
                      setEstimatedRecipients(null);
                    }}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue>{SEGMENT_LABELS[draft.segmentType]}</SelectValue>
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

                {draft.segmentType === 'STORE_CUSTOMERS' && (
                  <div className="space-y-1.5">
                    <Label>Commerce partenaire</Label>
                    <Select
                      value={draft.targetStoreUid}
                      disabled={isSubmitting}
                      onValueChange={(v) => {
                        updateField('targetStoreUid', v ?? '');
                        setEstimatedRecipients(null);
                      }}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Sélectionner un commerce...">
                          {stores.find((s) => s.uid === draft.targetStoreUid)?.name ??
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

                {draft.segmentType === 'INACTIVE_USERS' && (
                  <div className="space-y-1.5">
                    <Label htmlFor="inactive-days">Inactifs depuis (jours)</Label>
                    <Input
                      id="inactive-days"
                      type="number"
                      min={1}
                      max={365}
                      disabled={isSubmitting}
                      value={draft.inactiveDays}
                      onChange={(e) => updateField('inactiveDays', e.target.value)}
                    />
                    {fieldErrors.inactiveDays && (
                      <p className="text-destructive text-xs">{fieldErrors.inactiveDays}</p>
                    )}
                  </div>
                )}

                {draft.segmentType === 'NEAR_VFP' && (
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
                      value={draft.nearVfpMinPurchases}
                      onChange={(e) => updateField('nearVfpMinPurchases', e.target.value)}
                    />
                    {fieldErrors.nearVfpMinPurchases && (
                      <p className="text-destructive text-xs">{fieldErrors.nearVfpMinPurchases}</p>
                    )}
                  </div>
                )}
              </div>
            </div>

            <Separator />

            <div className="space-y-2">
              <Label>Contenu HTML du message</Label>
              <HtmlCampaignEditor
                value={draft.htmlContent}
                onChange={(html) => updateField('htmlContent', html)}
                emailSubject={draft.subject}
                disabled={isSubmitting}
                error={fieldErrors.htmlContent}
              />
            </div>

            <Separator />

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
                  checked={draft.sendNow}
                  disabled={isSubmitting}
                  onCheckedChange={(checked) => updateField('sendNow', checked)}
                />
              </div>

              {!draft.sendNow && (
                <div className="space-y-1.5">
                  <Label htmlFor="scheduled-at">Date et heure d&apos;envoi</Label>
                  <Input
                    id="scheduled-at"
                    type="datetime-local"
                    disabled={isSubmitting}
                    value={draft.scheduledAt}
                    onChange={(e) => updateField('scheduledAt', e.target.value)}
                  />
                  {fieldErrors.scheduledAt && (
                    <p className="text-destructive text-xs">{fieldErrors.scheduledAt}</p>
                  )}
                </div>
              )}

              <div className="space-y-1.5">
                <Label>Récurrence</Label>
                <Select
                  value={draft.recurrenceType}
                  disabled={isSubmitting}
                  onValueChange={(v) => updateField('recurrenceType', v as CampaignRecurrenceType)}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue>{RECURRENCE_LABELS[draft.recurrenceType]}</SelectValue>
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
            <Button type="button" variant="outline" disabled={isSubmitting} onClick={onCancel}>
              Annuler
            </Button>
            <Button type="submit" disabled={isSubmitting} className="gap-1.5">
              {isSubmitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Traitement...
                </>
              ) : draft.sendNow ? (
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

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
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
              <span className="font-semibold">{pendingPayload?.title}</span>
            </p>
            <p>
              <span className="text-muted-foreground">Segment :</span>{' '}
              <span className="font-medium">
                {pendingPayload ? SEGMENT_LABELS[pendingPayload.segmentType] : ''}
              </span>
            </p>
            <p>
              <span className="text-muted-foreground">Canal :</span>{' '}
              <span className="font-medium">
                {pendingPayload ? CHANNEL_LABELS[pendingPayload.channel] : ''}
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
              onClick={() => setConfirmOpen(false)}
            >
              Annuler
            </Button>
            <Button
              type="button"
              disabled={isSubmitting}
              onClick={() => {
                if (pendingPayload) {
                  void executeCreate(pendingPayload);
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
    </>
  );
}
