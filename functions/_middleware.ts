// ShadeDay Pages middleware: PiNet CSP on every response, and HTTP 404 +
// X-Robots-Tag: noindex, nofollow for unknown routes. Never sends X-Frame-Options.
// X-Robots-Tag is only ever set on 404 responses.

const CSP = "frame-ancestors 'self' https://*.pinet.com https://*.minepi.com";

const SPA_ROUTES = new Set(['/', '/index.html', '/daily', '/studio', '/drops', '/passes', '/support']);

interface Ctx {
  request: Request;
  next: () => Promise<Response>;
}

function normalize(pathname: string): string {
  if (pathname.length > 1) {
    const trimmed = pathname.replace(/\/+$/, '');
    return trimmed === '' ? '/' : trimmed;
  }
  return pathname;
}

function decorate(res: Response, status: number, body?: BodyInit | null): Response {
  const headers = new Headers(res.headers);
  headers.set('Content-Security-Policy', CSP);
  headers.delete('X-Frame-Options');
  if (status === 404) headers.set('X-Robots-Tag', 'noindex, nofollow');
  else headers.delete('X-Robots-Tag');
  return new Response(body === undefined ? res.body : body, {
    status,
    statusText: status === res.status ? res.statusText : undefined,
    headers,
  });
}

export async function onRequest(context: Ctx): Promise<Response> {
  const url = new URL(context.request.url);
  const path = normalize(url.pathname);
  const res = await context.next();
  const type = res.headers.get('content-type') || '';
  const isHtml = type.includes('text/html');

  if (path === '/api' || path.startsWith('/api/')) {
    // Unknown API paths fall through to the SPA shell; turn those into real 404s.
    if (isHtml || res.status === 404) {
      return decorate(
        new Response(null, { headers: { 'content-type': 'application/json; charset=utf-8' } }),
        404,
        JSON.stringify({ error: 'API route not found' })
      );
    }
    return decorate(res, res.status);
  }

  if (SPA_ROUTES.has(path)) {
    return decorate(res, res.status === 404 ? 404 : 200);
  }

  // Static files (assets, favicon, etc.)
  if (/\.[a-zA-Z0-9]{1,8}$/.test(path) && path !== '/index.html') {
    if (res.status === 404 || isHtml) {
      return decorate(new Response(null, { headers: { 'content-type': 'text/plain; charset=utf-8' } }), 404, 'Not found');
    }
    return decorate(res, res.status);
  }

  // Unknown app route -> 404 (serve the SPA shell so the app can show a not-found view)
  let body: BodyInit | null = res.body;
  if (!isHtml) {
    const shell = await context.next();
    body = shell.body;
  }
  if (context.request.method === 'HEAD') body = null;
  const notFound = decorate(
    new Response(null, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } }),
    404,
    body
  );
  return notFound;
}
