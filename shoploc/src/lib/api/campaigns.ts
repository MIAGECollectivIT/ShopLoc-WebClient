import { fetchWithTimeout, getUsersApiEndpoint } from './core';
import { getAuthToken } from '@/lib/auth';
import type {
  AudiencePreviewPayload,
  CampaignExecution,
  CreateCampaignPayload,
  PromotionalCampaign,
  UserCampaignNotification,
} from '@/types/campaign';

function authHeaders(authToken?: string, contentType = false): HeadersInit {
  const token = authToken || getAuthToken();
  return {
    Accept: 'application/json',
    ...(contentType ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function parseError(res: Response, fallback: string): Promise<string> {
  const body = await res.json().catch(() => null);
  return (
    (body && typeof body.message === 'string' && body.message) || `${fallback} (HTTP ${res.status})`
  );
}

async function postCampaignAction(
  publicId: string,
  action: 'send-now' | 'pause' | 'resume' | 'cancel',
  fallbackMessage: string,
  authToken?: string
): Promise<PromotionalCampaign> {
  const res = await fetchWithTimeout(
    getUsersApiEndpoint(`/v1/admin/campaigns/${encodeURIComponent(publicId)}/${action}`),
    {
      method: 'POST',
      headers: authHeaders(authToken),
    }
  );
  if (!res.ok) {
    throw new Error(await parseError(res, fallbackMessage));
  }
  return (await res.json()) as PromotionalCampaign;
}

export async function listCampaigns(authToken?: string): Promise<PromotionalCampaign[]> {
  const res = await fetchWithTimeout(getUsersApiEndpoint('/v1/admin/campaigns'), {
    method: 'GET',
    headers: authHeaders(authToken),
  });
  if (!res.ok) {
    throw new Error(await parseError(res, 'Impossible de charger les campagnes'));
  }
  return (await res.json()) as PromotionalCampaign[];
}

export async function getCampaignExecutions(
  publicId: string,
  authToken?: string
): Promise<CampaignExecution[]> {
  const res = await fetchWithTimeout(
    getUsersApiEndpoint(`/v1/admin/campaigns/${encodeURIComponent(publicId)}/executions`),
    {
      method: 'GET',
      headers: authHeaders(authToken),
    }
  );
  if (!res.ok) {
    throw new Error(await parseError(res, "Impossible de charger l'historique d'exécution"));
  }
  return (await res.json()) as CampaignExecution[];
}

export async function previewCampaignAudience(
  payload: AudiencePreviewPayload,
  authToken?: string
): Promise<number> {
  const res = await fetchWithTimeout(getUsersApiEndpoint('/v1/admin/campaigns/preview-audience'), {
    method: 'POST',
    headers: authHeaders(authToken, true),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(await parseError(res, "Impossible d'estimer l'audience"));
  }
  const data = (await res.json()) as { estimatedRecipients?: number };
  return data.estimatedRecipients ?? 0;
}

export async function createCampaign(
  payload: CreateCampaignPayload,
  authToken?: string
): Promise<PromotionalCampaign> {
  const res = await fetchWithTimeout(getUsersApiEndpoint('/v1/admin/campaigns'), {
    method: 'POST',
    headers: authHeaders(authToken, true),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(await parseError(res, 'Impossible de créer la campagne'));
  }
  return (await res.json()) as PromotionalCampaign;
}

export function sendCampaignNow(publicId: string, authToken?: string) {
  return postCampaignAction(publicId, 'send-now', "Impossible d'envoyer la campagne", authToken);
}

export function pauseCampaign(publicId: string, authToken?: string) {
  return postCampaignAction(publicId, 'pause', 'Impossible de suspendre la campagne', authToken);
}

export function resumeCampaign(publicId: string, authToken?: string) {
  return postCampaignAction(publicId, 'resume', 'Impossible de réactiver la campagne', authToken);
}

export function cancelCampaign(publicId: string, authToken?: string) {
  return postCampaignAction(publicId, 'cancel', "Impossible d'annuler la campagne", authToken);
}

export async function getUserCampaignNotifications(
  authToken?: string
): Promise<UserCampaignNotification[]> {
  const res = await fetchWithTimeout(getUsersApiEndpoint('/v1/users/me/campaign-notifications'), {
    method: 'GET',
    headers: authHeaders(authToken),
  });
  if (!res.ok) {
    throw new Error(
      await parseError(res, 'Impossible de charger les notifications promotionnelles')
    );
  }
  return (await res.json()) as UserCampaignNotification[];
}

export async function markCampaignNotificationRead(
  uid: string,
  authToken?: string
): Promise<UserCampaignNotification> {
  const res = await fetchWithTimeout(
    getUsersApiEndpoint(`/v1/users/me/campaign-notifications/${encodeURIComponent(uid)}/read`),
    {
      method: 'PATCH',
      headers: authHeaders(authToken),
    }
  );
  if (!res.ok) {
    throw new Error(await parseError(res, 'Impossible de marquer la notification comme lue'));
  }
  return (await res.json()) as UserCampaignNotification;
}

export async function markAllCampaignNotificationsRead(authToken?: string): Promise<void> {
  const res = await fetchWithTimeout(
    getUsersApiEndpoint('/v1/users/me/campaign-notifications/read-all'),
    {
      method: 'POST',
      headers: authHeaders(authToken),
    }
  );
  if (!res.ok) {
    throw new Error(await parseError(res, 'Impossible de tout marquer comme lu'));
  }
}
