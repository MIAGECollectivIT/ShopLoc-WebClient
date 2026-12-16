export const prerender = false;

import type { APIRoute } from 'astro';

export const GET: APIRoute = async ({ locals, redirect }) => {
  if (!locals.user) {
    return redirect('/login');
  }
  if (locals.user.role !== 'ADMIN') {
    return new Response('FORBIDDEN', {
      status: 403,
      headers: { 'Cache-Control': 'no-store, private' },
    });
  }

  return new Response('OK', {
    status: 200,
    headers: {
      'Cache-Control': 'no-store, private',
      'X-Webauth-User': locals.user.email || locals.user.id,
    },
  });
};
