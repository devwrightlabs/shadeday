// POST /api/auth/pi — server-side Pi access token verification via Pi Platform GET /v2/me.
const PI_ME_URL = 'https://api.minepi.com/v2/me';

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

export async function onRequestPost(context: { request: Request }): Promise<Response> {
  let body: unknown;
  try {
    body = await context.request.json();
  } catch {
    return json({ error: 'Invalid JSON body' }, 400);
  }

  const raw = body && typeof body === 'object' ? (body as { accessToken?: unknown }).accessToken : undefined;
  const accessToken = typeof raw === 'string' ? raw.trim() : '';
  if (!accessToken) {
    return json({ error: 'Missing Pi accessToken' }, 400);
  }

  let res: Response;
  try {
    res = await fetch(PI_ME_URL, {
      method: 'GET',
      headers: { Authorization: 'Bearer ' + accessToken, Accept: 'application/json' },
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    return json({ error: 'Pi Platform verification unavailable' }, 502);
  }

  if (res.status === 401 || res.status === 403) {
    return json({ error: 'Invalid Pi access token' }, 401);
  }
  if (!res.ok) {
    return json({ error: 'Pi Platform verification failed', status: res.status }, 502);
  }

  const data = (await res.json().catch(() => null)) as { uid?: unknown; username?: unknown } | null;
  const uid = typeof data?.uid === 'string' ? data.uid.trim() : '';
  const username = typeof data?.username === 'string' ? data.username.trim() : '';
  if (!uid || !username) {
    return json({ error: 'Pi Platform response missing uid or username' }, 401);
  }

  return json({ verified: true, user: { uid, username } }, 200);
}

export async function onRequestGet(): Promise<Response> {
  return json({ error: 'Method not allowed. Use POST.' }, 405);
}
