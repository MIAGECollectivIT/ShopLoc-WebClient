export type CampaignCategory =
  'PROMOTION' | 'SATISFACTION_SURVEY' | 'REACTIVATION' | 'VFP_INFO' | 'NEWSLETTER';

export type CampaignChannel = 'EMAIL' | 'IN_APP' | 'BOTH';

export type CampaignSegmentType =
  'ALL_CLIENTS' | 'VFP_MEMBERS' | 'NEAR_VFP' | 'STORE_CUSTOMERS' | 'INACTIVE_USERS';

export type CampaignRecurrenceType = 'NONE' | 'DAILY' | 'WEEKLY' | 'MONTHLY';

export type CampaignStatus =
  'DRAFT' | 'SCHEDULED' | 'RUNNING' | 'SENT' | 'PAUSED' | 'CANCELLED' | 'FAILED';

export interface PromotionalCampaign {
  publicId: string;
  title: string;
  subject: string;
  htmlContent: string;
  category: CampaignCategory;
  channel: CampaignChannel;
  segmentType: CampaignSegmentType;
  targetStoreUid?: string | null;
  inactiveDays?: number | null;
  nearVfpMinPurchases?: number | null;
  recurrenceType: CampaignRecurrenceType;
  status: CampaignStatus;
  scheduledAt?: string | null;
  nextRunAt?: string | null;
  lastRunAt?: string | null;
  lastRecipientCount: number;
  totalRecipientsReached: number;
  lastError?: string | null;
  createdBy?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CampaignExecution {
  publicId: string;
  executedAt: string;
  status: string;
  recipientCount: number;
  emailsSent: number;
  inAppSent: number;
  failureCount: number;
  errorMessage?: string | null;
}

export interface CreateCampaignPayload {
  title: string;
  subject: string;
  htmlContent: string;
  category: CampaignCategory;
  channel: CampaignChannel;
  segmentType: CampaignSegmentType;
  targetStoreUid?: string | null;
  inactiveDays?: number | null;
  nearVfpMinPurchases?: number | null;
  recurrenceType: CampaignRecurrenceType;
  scheduledAt?: string | null;
  sendNow: boolean;
}

export interface AudiencePreviewPayload {
  segmentType: CampaignSegmentType;
  targetStoreUid?: string | null;
  inactiveDays?: number | null;
  nearVfpMinPurchases?: number | null;
  channel: CampaignChannel;
}

export interface UserCampaignNotification {
  uid: string;
  campaignPublicId: string;
  category: CampaignCategory;
  title: string;
  message: string;
  htmlContent?: string | null;
  read: boolean;
  createdAt: string;
  readAt?: string | null;
}
