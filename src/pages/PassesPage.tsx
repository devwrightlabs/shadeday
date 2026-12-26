import { useCallback, useEffect, useState } from 'react';
import { Check, RefreshCw, ShieldCheck, Sparkles } from 'lucide-react';
import {
  fetchPegPayQuote,
  formatPiLabel,
  LivePiQuote,
  PEGPAY_PRODUCTS,
  PegPayProduct,
} from '../utils/pegpay';
import { ShadeDayState } from '../utils/storage';
import { PegPayModal } from '../components/PegPayModal';
import { ErrorStateCard, LoadingSkeletonCard, SuccessBanner } from '../components/StateViews';

interface PassesPageProps {
  state: ShadeDayState;
  onUnlockSku: (sku: 'palette_pack' | 'archive_pass') => void;
}

export function PassesPage({ state, onUnlockSku }: PassesPageProps) {
  const [quotes, setQuotes] = useState<Record<string, LivePiQuote>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [checkoutProduct, setCheckoutProduct] = useState<PegPayProduct | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const loadAllQuotes = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [qPack, qArchive] = await Promise.all([
        fetchPegPayQuote('palette_pack'),
        fetchPegPayQuote('archive_pass'),
      ]);
      setQuotes({
        palette_pack: qPack,
        archive_pass: qArchive,
      });
    } catch {
      setError('Could not refresh live Pi quotes right now. Tap Retry to fetch again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAllQuotes();
  }, [loadAllQuotes]);

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2 px-1">
        <div>
          <h1 className="text-lg font-extrabold text-[#171513]">Pi Passes &amp; Studio Packs</h1>
          <p className="text-xs text-[#6B655E]">
            One-time non-custodial Pi unlocks. Nothing here changes daily game scores.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadAllQuotes()}
          aria-label="Refresh Pi quotes"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#E7E2DA] bg-white text-[#171513]"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {toast && <SuccessBanner message={toast} />}

      {error && <ErrorStateCard message={error} onRetry={() => void loadAllQuotes()} />}

      {loading ? (
        <div className="space-y-3">
          <LoadingSkeletonCard lines={3} />
          <LoadingSkeletonCard lines={4} />
        </div>
      ) : (
        <div className="space-y-3">
          {PEGPAY_PRODUCTS.map((product) => {
            const isFree = product.sku === 'free';
            const unlocked =
              isFree ||
              (product.sku === 'palette_pack' && state.entitlements.palette_pack) ||
              (product.sku === 'archive_pass' && state.entitlements.archive_pass);
            const liveQuote = quotes[product.sku];
            const piDisplay = isFree
              ? '0 Pi'
              : liveQuote
                ? formatPiLabel(liveQuote.piAmount)
                : '… Pi';

            return (
              <article
                key={product.sku}
                className={`rounded-3xl border p-5 space-y-3.5 ${
                  product.sku === 'archive_pass'
                    ? 'border-[#171513] bg-white shadow-sm'
                    : 'border-[#E7E2DA] bg-white'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#F4EFE7] px-2.5 py-0.5 text-[12px] font-bold uppercase tracking-wider text-[#4C463F]">
                      <Sparkles className="h-3 w-3 text-[#E05A47]" />
                      {product.badge}
                    </span>
                    <h2 className="mt-1.5 text-base font-extrabold text-[#171513]">
                      {product.name}
                    </h2>
                  </div>
                  <div className="text-right">
                    <p className="text-xl font-extrabold tracking-tight text-[#171513]">
                      {piDisplay}
                    </p>
                    <p className="text-[12px] font-medium text-[#6B655E]">
                      {isFree ? 'Forever' : 'One-time · Pi only'}
                    </p>
                  </div>
                </div>

                <p className="text-xs leading-relaxed text-[#5E5851]">{product.tagline}</p>

                <ul className="space-y-1.5">
                  {product.highlights.map((h) => (
                    <li key={h} className="flex items-start gap-2 text-xs text-[#171513]">
                      <Check className="h-4 w-4 shrink-0 text-[#2A8C82] mt-0.5" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>

                {unlocked ? (
                  <div className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#EFFAF7] text-xs font-bold text-[#165C52]">
                    <Check className="h-4 w-4" />
                    {isFree ? 'Active by default' : 'Unlocked on this device'}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setCheckoutProduct(product)}
                    className="flex min-h-[48px] w-full items-center justify-center rounded-2xl bg-[#171513] px-4 text-xs font-bold text-[#FAF8F5] active:scale-[0.99]"
                  >
                    Unlock with {piDisplay}
                  </button>
                )}
              </article>
            );
          })}
        </div>
      )}

      <div className="flex items-center justify-between rounded-2xl border border-[#E7E2DA] bg-[#F5F1EA] px-4 py-3 text-[12px] text-[#5E5851]">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="h-4 w-4 text-[#2A8C82]" />
          Non-custodial · zero seed phrases
        </span>
        <span className="font-semibold text-[#171513]">Powered by PegPay</span>
      </div>

      {checkoutProduct && checkoutProduct.sku !== 'free' && (
        <PegPayModal
          open={true}
          sku={checkoutProduct.sku}
          title={checkoutProduct.name}
          subtitle={checkoutProduct.tagline}
          onClose={() => setCheckoutProduct(null)}
          onConfirmed={(quote) => {
            if (checkoutProduct.sku === 'palette_pack' || checkoutProduct.sku === 'archive_pass') {
              onUnlockSku(checkoutProduct.sku);
              setToast(`Unlocked ${checkoutProduct.name} (${quote.piAmount} Pi via PegPay)!`);
            }
            setCheckoutProduct(null);
          }}
        />
      )}
    </div>
  );
}
