// Cloudflare Pages Function: PegPay USD->Pi quote endpoint for ShadeDay.
// Live rates come ONLY from the PEGPAY service binding (pi-gateway).
// If the binding is missing or fails, we fall back honestly to the reference rate
// and label it rateSource: "reference" — never "pegpay".

interface PegPayBinding {
  fetch: (input: string, init?: RequestInit) => Promise<Response>;
}

interface Env {
  PEGPAY?: PegPayBinding;
}

const SKU_USD_CENTS: Record<string, number> = {
  palette_pack: 99,
  archive_pass: 299,
};

// Creator tips are fixed Pi amounts (not USD-pegged).
const TIP_PI: Record<string, string> = {
  tip_5: '5.00',
  tip_15: '15.00',
  tip_30: '30.00',
};

const REFERENCE_PI_USD = 0.05622;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}

async function livePegPayRate(env: Env): Promise<number | null> {
  if (!env || !env.PEGPAY || typeof env.PEGPAY.fetch !== 'function') return null;
  try {
    const res = await env.PEGPAY.fetch('https://pegpay.internal/v1/dashboard/price', {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const data = (await res.json().catch(() => null)) as
      | { piUsdRate?: unknown; priceUsd?: unknown; isLive?: unknown }
      | null;
    if (!data || typeof data !== 'object') return null;
    if (data.isLive === false) return null;
    const rate = Number(data.piUsdRate ?? data.priceUsd);
    return Number.isFinite(rate) && rate > 0 ? rate : null;
  } catch {
    return null;
  }
}

export async function onRequestGet(context: { request: Request; env: Env }): Promise<Response> {
  const url = new URL(context.request.url);
  const sku = url.searchParams.get('sku') || '';

  if (sku === 'free') {
    return json({ sku, piAmount: '0.00', rateSource: 'reference', provider: 'PegPay' });
  }

  if (sku in TIP_PI) {
    return json({ sku, piAmount: TIP_PI[sku], rateSource: 'reference', provider: 'PegPay' });
  }

  const usdCents = SKU_USD_CENTS[sku];
  if (!usdCents) {
    return json({ error: 'Unknown SKU' }, 400);
  }

  const live = await livePegPayRate(context.env);
  const piUsd = live ?? REFERENCE_PI_USD;
  const rateSource: 'pegpay' | 'reference' = live !== null ? 'pegpay' : 'reference';
  const piAmount = (usdCents / 100 / piUsd).toFixed(2);

  return json({ sku, piAmount, rateSource, provider: 'PegPay' });
}
