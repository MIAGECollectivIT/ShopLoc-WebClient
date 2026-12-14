import type {
  CampaignCategory,
  CampaignChannel,
  CampaignRecurrenceType,
  CampaignSegmentType,
  CampaignStatus,
  PromotionalCampaign,
} from '@/types/campaign';
import type { Store } from '@/types/store';

export const STATUS_BADGE_MAP: Record<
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

export const SEGMENT_LABELS: Record<CampaignSegmentType, string> = {
  ALL_CLIENTS: 'Tous les clients actifs',
  VFP_MEMBERS: 'Membres VFP actifs (Very Faithful Person)',
  NEAR_VFP: 'Clients proches du statut VFP',
  STORE_CUSTOMERS: 'Clients ayant acheté dans un commerce',
  INACTIVE_USERS: 'Clients inactifs depuis X jours',
};

export const CATEGORY_LABELS: Record<CampaignCategory, string> = {
  PROMOTION: 'Offre promotionnelle',
  SATISFACTION_SURVEY: 'Enquête de satisfaction',
  REACTIVATION: 'Réactivation',
  VFP_INFO: 'Information VFP',
  NEWSLETTER: 'Newsletter',
};

export const RECURRENCE_LABELS: Record<CampaignRecurrenceType, string> = {
  NONE: 'Envoi unique',
  DAILY: 'Quotidienne',
  WEEKLY: 'Hebdomadaire',
  MONTHLY: 'Mensuelle',
};

export const CHANNEL_LABELS: Record<CampaignChannel, string> = {
  EMAIL: 'E-mail HTML',
  IN_APP: 'Notification in-app',
  BOTH: 'E-mail + Notification in-app',
};

export function formatCampaignError(rawError: string): string {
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

export function formatCampaignDate(iso?: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('fr-FR', {
    dateStyle: 'short',
    timeStyle: 'short',
  });
}

export function formatSegmentDetail(campaign: PromotionalCampaign, stores: Store[]): string {
  const base = SEGMENT_LABELS[campaign.segmentType];
  if (campaign.segmentType === 'STORE_CUSTOMERS' && campaign.targetStoreUid) {
    const storeName = stores.find((s) => s.uid === campaign.targetStoreUid)?.name;
    return storeName ? `${base} (${storeName})` : base;
  }
  if (campaign.segmentType === 'INACTIVE_USERS' && campaign.inactiveDays) {
    return base.replace('X', String(campaign.inactiveDays));
  }
  if (campaign.segmentType === 'NEAR_VFP' && campaign.nearVfpMinPurchases) {
    return `${base} (≥ ${campaign.nearVfpMinPurchases} achats)`;
  }
  return base;
}
