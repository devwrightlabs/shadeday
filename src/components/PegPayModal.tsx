import { useEffect, useState } from 'react';
import { Check, Clock, Copy, RefreshCw, ShieldCheck, X } from 'lucide-react';
import {
  fetchPegPayQuote,
  formatPiLabel,
  isQuoteExpired,
  LivePiQuote,
  PegPaySku,
  secondsRemaining,
} from '../utils/pegpay';
import { isPiBrowser } from '../utils/piAuth';

interface PegPayModalProps {
  open: boolean;
  sku: PegPaySku;
  title: string;
  subtitle: string;
  recipientNote?: string;
  onClose: () => void;
  onConfirmed: (quote: LivePiQuote) => void;
}

export function PegPayModal({
  open,
  sku,
  title,
  subtitle,
  recipientNote,
  onClose,
  onConfirmed,
}: PegPayModalProps) {
  const [quote, setQuote] = useState<LivePiQuote | null>(null);
  const [loading, setLoading] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadQuote = async () => {
    setLoading(true);
    setCopied(false);
    try {
      const q = await fetchPegPayQuote(sku);
      setQuote(q);
      setNow(Date.now());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    void loadQuote();
  }, [open, sku]);

  useEffect(() => {
    if (!open || !quote) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [open, quote]);

  if (!open) return null;

  const expired = quote ? isQuoteExpired(quote, now) : false;
  const remaining = quote ? secondsRemaining(quote, now) : 0;

  const handleCopyAmount = async () => {
    if (!quote || expired) return;
    try {
      await navigator.clipboard.writeText(quote.piAmount);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(true);
    }
  };

  const handlePay = () => {
    if (!quote || expired) return;
    setSubmitting(true);
    window.setTimeout(() => {
      setSubmitting(false);
      onConfirmed(quote);
    }, 450);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-3"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full max-w-[406px] rounded-3xl border border-[#E7E2DA] bg-[#FAF8F5] p-5 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[12px] font-semibold uppercase tracking-wider text-[#6B655E]">
              Non-Custodial Pi Checkout
            </p>
            <h2 className="text-lg font-bold text-[#171513] mt-0.5">{title}</h2>
            <p className="text-xs text-[#6B655E] mt-0.5">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close checkout"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#E7E2DA] bg-white text-[#171513]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {recipientNote && (
          <div className="rounded-xl bg-[#F2ECE3] px-3.5 py-2.5 text-xs text-[#4C463F]">
            {recipientNote}
          </div>
        )}

        <div className="rounded-2xl border border-[#E7E2DA] bg-white p-4 space-y-3">
          {loading || !quote ? (
            <div className="space-y-2 animate-pulse">
              <div className="h-3 w-24 rounded-full bg-[#EAE4DC]" />
              <div className="h-8 w-32 rounded-lg bg-[#EAE4DC]" />
            </div>
          ) : (
            <>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-medium text-[#6B655E]">Total in Pi</span>
                <span className="text-2xl font-extrabold tracking-tight text-[#171513]">
                  {formatPiLabel(quote.piAmount)}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 text-[#6B655E]">
                  <Clock className="h-3.5 w-3.5" />
                  {expired ? 'Quote expired' : `Quote locked · ${remaining}s left`}
                </span>
                <span className="rounded-full bg-[#F3EDE4] px-2 py-0.5 text-[12px] font-medium text-[#4C463F]">
                  {quote.rateSource === 'pegpay' ? 'Live PegPay rate' : 'Reference rate'}
                </span>
              </div>

              {expired ? (
                <button
                  type="button"
                  onClick={() => void loadQuote()}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#E05A47] px-4 text-sm font-semibold text-white active:scale-[0.99]"
                >
                  <RefreshCw className="h-4 w-4" />
                  Refresh Pi Quote
                </button>
              ) : (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyAmount()}
                    disabled={expired}
                    className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#D8D0C5] bg-[#FAF8F5] px-3 text-xs font-semibold text-[#171513] disabled:opacity-45"
                  >
                    {copied ? <Check className="h-4 w-4 text-[#2A8C82]" /> : <Copy className="h-4 w-4" />}
                    {copied ? 'Copied' : 'Copy exact amount'}
                  </button>
                  <button
                    type="button"
                    onClick={handlePay}
                    disabled={expired || submitting}
                    className="flex min-h-[44px] flex-[1.3] items-center justify-center rounded-xl bg-[#171513] px-4 text-xs font-semibold text-[#FAF8F5] disabled:opacity-45 active:scale-[0.99]"
                  >
                    {submitting
                      ? 'Confirming…'
                      : isPiBrowser()
                        ? `Pay ${formatPiLabel(quote.piAmount)}`
                        : `Confirm ${formatPiLabel(quote.piAmount)}`}
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        <div className="flex items-center justify-between text-[12px] text-[#6B655E]">
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="h-3.5 w-3.5 text-[#2A8C82]" />
            Non-custodial · no seed phrases
          </span>
          <span className="font-medium">Powered by PegPay</span>
        </div>
      </div>
    </div>
  );
}
