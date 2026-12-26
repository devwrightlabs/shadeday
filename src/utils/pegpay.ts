/**
 * ShadeDay Public PegPay SDK client.
 *
 * - Strictly non-custodial: zero seed phrases, zero held balances, zero escrow.
 * - Prices are pegged in USD internally and displayed strictly in Pi with subtle "Powered by PegPay".
 * - Quotes carry a 90-second expiry window. Expired quotes lock copy/checkout until refreshed.
 */

export const REFERENCE_PI_USD = 0.05622; // Kraken Dec 26, 2026 snapshot
export const QUOTE_TTL_MS = 90_000;
export const QUOTE_CACHE_KEY = 'shadeday_pegpay_quotes_v1';

export type PegPaySku = 'free' | 'palette_pack' | 'archive_pass' | 'tip_5' | 'tip_15' | 'tip_30';
export type RateSource = 'pegpay' | 'cached' | 'reference';

export interface PegPayProduct {
  sku: 'free' | 'palette_pack' | 'archive_pass';
  name: string;
  badge: string;
  usdCents: number;
  oneTime: boolean;
  tagline: string;
  highlights: string[];
}

export interface LivePiQuote {
  sku: PegPaySku;
  piAmount: string; // e.g. "17.61"
  rateSource: RateSource;
  issuedAt: number;
  expiresAt: number;
}

export const PEGPAY_PRODUCTS: PegPayProduct[] = [
  {
    sku: 'free',
    name: 'Free Daily & Studio',
    badge: 'Always Free',
    usdCents: 0,
    oneTime: true,
    tagline: 'Daily 5-color challenge, offline local vault, WCAG checker & basic CSS/PNG export.',
    highlights: [
      'Same 5 daily colors worldwide at 00:00 UTC',
      'Offline-first local palette saves (no forced login)',
      'Live WCAG 2.2 AA/AAA contrast + 1-tap Auto-Fix',
      'Real-world UI, Room & Outfit mockup previewer',
      'Free CSS, Tailwind & PNG share-card export',
    ],
  },
  {
    sku: 'palette_pack',
    name: 'Palette Pack',
    badge: 'Cosmetic Studio',
    usdCents: 99,
    oneTime: true,
    tagline: 'Curated seasonal share-card frames & studio themes. Purely cosmetic — never affects scores.',
    highlights: [
      '4 Collector Share-Card Frames (Kyoto Ink, Terracotta Sun, Polar Studio, Velvet Midnight)',
      '1-tap seasonal studio harmony presets',
      'Custom Pi-Stamped Drop badge borders',
      'One-time Pi unlock · non-custodial via PegPay',
    ],
  },
  {
    sku: 'archive_pass',
    name: 'Archive & Practice Pass',
    badge: 'Creator Favorite',
    usdCents: 299,
    oneTime: true,
    tagline: 'Full historical daily color archive, unlimited practice, and Pro design token exports.',
    highlights: [
      'Replay past daily puzzles from the full archive',
      'Unlimited Practice Mode + 2-second Hard Eye timer',
      'Unlimited custom palette vault saves',
      'Pro exports: Tailwind v4 @theme & Figma JSON tokens',
    ],
  },
];

export const CREATOR_TIP_AMOUNTS: { sku: 'tip_5' | 'tip_15' | 'tip_30'; piAmount: string; label: string }[] = [
  { sku: 'tip_5', piAmount: '5.00', label: '5 Pi Coffee' },
  { sku: 'tip_15', piAmount: '15.00', label: '15 Pi Swatch Fan' },
  { sku: 'tip_30', piAmount: '30.00', label: '30 Pi Studio Patron' },
];

export function formatPiFromUsdCents(usdCents: number, piUsd = REFERENCE_PI_USD): string {
  if (usdCents <= 0) return '0.00';
  const pi = usdCents / 100 / piUsd;
  return pi.toFixed(2);
}

export function formatPiLabel(piAmount: string): string {
  return `${piAmount} Pi`;
}

export function isQuoteExpired(quote: LivePiQuote, now = Date.now()): boolean {
  return now >= quote.expiresAt;
}

export function secondsRemaining(quote: LivePiQuote, now = Date.now()): number {
  return Math.max(0, Math.ceil((quote.expiresAt - now) / 1000));
}

export function buildReferenceQuote(sku: PegPaySku, now = Date.now()): LivePiQuote {
  if (sku === 'tip_5') return { sku, piAmount: '5.00', rateSource: 'reference', issuedAt: now, expiresAt: now + QUOTE_TTL_MS };
  if (sku === 'tip_15') return { sku, piAmount: '15.00', rateSource: 'reference', issuedAt: now, expiresAt: now + QUOTE_TTL_MS };
  if (sku === 'tip_30') return { sku, piAmount: '30.00', rateSource: 'reference', issuedAt: now, expiresAt: now + QUOTE_TTL_MS };

  const product = PEGPAY_PRODUCTS.find((p) => p.sku === sku);
  const piAmount = product ? formatPiFromUsdCents(product.usdCents) : '0.00';
  return {
    sku,
    piAmount,
    rateSource: 'reference',
    issuedAt: now,
    expiresAt: now + QUOTE_TTL_MS,
  };
}

export async function fetchPegPayQuote(sku: PegPaySku): Promise<LivePiQuote> {
  const now = Date.now();
  if (sku === 'free' || sku.startsWith('tip_')) {
    return buildReferenceQuote(sku, now);
  }
  try {
    const res = await fetch(`/api/pegpay/quote?sku=${encodeURIComponent(sku)}`, {
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      const data = (await res.json()) as { piAmount?: string; rateSource?: RateSource };
      if (data.piAmount && /^\d+\.\d{2}$/.test(data.piAmount)) {
        const quote: LivePiQuote = {
          sku,
          piAmount: data.piAmount,
          rateSource: data.rateSource === 'pegpay' ? 'pegpay' : 'reference',
          issuedAt: now,
          expiresAt: now + QUOTE_TTL_MS,
        };
        try {
          const prev = JSON.parse(localStorage.getItem(QUOTE_CACHE_KEY) || '{}') as Record<string, LivePiQuote>;
          prev[sku] = quote;
          localStorage.setItem(QUOTE_CACHE_KEY, JSON.stringify(prev));
        } catch {
          // ignore storage quota errors
        }
        return quote;
      }
    }
  } catch {
    // fallback to cached or reference quote
  }

  try {
    const cached = JSON.parse(localStorage.getItem(QUOTE_CACHE_KEY) || '{}') as Record<string, LivePiQuote>;
    if (cached[sku]?.piAmount) {
      return {
        sku,
        piAmount: cached[sku].piAmount,
        rateSource: 'cached',
        issuedAt: now,
        expiresAt: now + QUOTE_TTL_MS,
      };
    }
  } catch {
    // ignore
  }

  return buildReferenceQuote(sku, now);
}
