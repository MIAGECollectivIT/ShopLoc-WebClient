export const prerender = false;

import type { APIRoute } from 'astro';
import { getMonitoringSnapshot, MonitoringQuerySchema } from '@/lib/server/prometheus';

export const GET: APIRoute = async ({ url, locals }) => {
  if (!locals.user) {
    return new Response(JSON.stringify({ error: 'UNAUTHORIZED' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store, private' },
    });
  }
  if (locals.user.role !== 'ADMIN') {
    return new Response(JSON.stringify({ error: 'FORBIDDEN' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store, private' },
    });
  }

  const parsed = MonitoringQuerySchema.safeParse({
    env: url.searchParams.get('env') ?? undefined,
    window: url.searchParams.get('window') ?? undefined,
  });

  if (!parsed.success) {
    return new Response(JSON.stringify({ error: 'INVALID_QUERY_PARAMETERS' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store, private' },
    });
  }

  const snapshot = await getMonitoringSnapshot(parsed.data.env, parsed.data.window);
  return new Response(JSON.stringify(snapshot), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store, private',
    },
  });
};
