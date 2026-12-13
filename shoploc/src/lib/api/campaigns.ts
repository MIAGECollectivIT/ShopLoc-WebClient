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

export async function sendCampaignNow(
  publicId: string,
  authToken?: string
): Promise<PromotionalCampaign> {
  const res = await fetchWithTimeout(
    getUsersApiEndpoint(`/v1/admin/campaigns/${encodeURIComponent(publicId)}/send-now`),
    {
      method: 'POST',
      headers: authHeaders(authToken),
    }
  );
  if (!res.ok) {
    throw new Error(await parseError(res, "Impossible d'envoyer la campagne"));
  }
  return (await res.json()) as PromotionalCampaign;
}

export async function pauseCampaign(
  publicId: string,
  authToken?: string
): Promise<PromotionalCampaign> {
  const res = await fetchWithTimeout(
    getUsersApiEndpoint(`/v1/admin/campaigns/${encodeURIComponent(publicId)}/pause`),
    {
      method: 'POST',
      headers: authHeaders(authToken),
    }
  );
  if (!res.ok) {
    throw new Error(await parseError(res, 'Impossible de suspendre la campagne'));
  }
  return (await res.json()) as PromotionalCampaign;
}

export async function resumeCampaign(
  publicId: string,
  authToken?: string
): Promise<PromotionalCampaign> {
  const res = await fetchWithTimeout(
    getUsersApiEndpoint(`/v1/admin/campaigns/${encodeURIComponent(publicId)}/resume`),
    {
      method: 'POST',
      headers: authHeaders(authToken),
    }
  );
  if (!res.ok) {
    throw new Error(await parseError(res, 'Impossible de réactiver la campagne'));
  }
  return (await res.json()) as PromotionalCampaign;
}

export async function cancelCampaign(
  publicId: string,
  authToken?: string
): Promise<PromotionalCampaign> {
  const res = await fetchWithTimeout(
    getUsersApiEndpoint(`/v1/admin/campaigns/${encodeURIComponent(publicId)}/cancel`),
    {
      method: 'POST',
      headers: authHeaders(authToken),
    }
  );
  if (!res.ok) {
    throw new Error(await parseError(res, "Impossible d'annuler la campagne"));
  }
  return (await res.json()) as PromotionalCampaign;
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
