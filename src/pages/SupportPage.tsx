import { FormEvent, useState } from 'react';
import { Check, Copy, HelpCircle, MessageSquare, ShieldCheck } from 'lucide-react';
import { ShadeDayState, SupportSubmission } from '../utils/storage';
import { ErrorStateCard, SuccessBanner } from '../components/StateViews';

interface SupportPageProps {
  state: ShadeDayState;
  onSubmitTicket: (ticket: SupportSubmission) => void;
}

const FAQS = [
  {
    q: 'Do I have to pay to save palettes or export CSS?',
    a: 'No. ShadeDay stores your palettes offline on your phone for free and includes CSS variables, Tailwind config, HEX lists, and PNG swatch sheets at 0 Pi.',
  },
  {
    q: 'How are Pi prices calculated?',
    a: 'Passes are priced via the public PegPay SDK in Pi only, using live market quotes with a 90-second lock window. ShadeDay is strictly non-custodial and never asks for your wallet passphrase.',
  },
  {
    q: 'Can friends without Pi Browser play my challenge link?',
    a: 'Yes! Friend challenge links work in any mobile or desktop browser as a guest. Signing in with Pi adds Pi-verified streaks and badges.',
  },
];

export function SupportPage({ state, onSubmitTicket }: SupportPageProps) {
  const [category, setCategory] = useState<SupportSubmission['category']>('feature');
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [copiedDiag, setCopiedDiag] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = message.trim();
    if (trimmed.length < 6) {
      setError('Please write at least a short sentence so the DevWright Labs team can help.');
      return;
    }
    setError(null);
    onSubmitTicket({
      id: `sup-${Date.now().toString(36)}`,
      category,
      message: trimmed,
      createdAt: new Date().toISOString(),
    });
    setMessage('');
    setSavedNotice('Feedback saved! Thank you for helping shape ShadeDay.');
  };

  const handleCopyDiagnostic = async () => {
    const diag = [
      'ShadeDay Support Diagnostic',
      `Streak: ${state.currentStreak}d (best ${state.bestStreak}d)`,
      `Saved Palettes: ${state.savedPalettes.length}`,
      `Passes: palette_pack=${state.entitlements.palette_pack}, archive_pass=${state.entitlements.archive_pass}`,
      `Viewport: ${window.innerWidth}x${window.innerHeight}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(diag);
    } catch {
      // ignore
    }
    setCopiedDiag(true);
    setTimeout(() => setCopiedDiag(false), 1800);
  };

  return (
    <div className="space-y-4">
      <div className="px-1">
        <h1 className="text-lg font-extrabold text-[#171513]">Support &amp; Feedback Hub</h1>
        <p className="text-xs text-[#6B655E]">
          Drop a bug report, feature wish, or PegPay question directly for DevWright Labs.
        </p>
      </div>

      {savedNotice && <SuccessBanner message={savedNotice} />}
      {error && <ErrorStateCard title="Check your message" message={error} />}

      <form
        onSubmit={handleSubmit}
        className="rounded-3xl border border-[#E7E2DA] bg-white p-4 space-y-3"
      >
        <div className="flex items-center gap-2 text-xs font-bold text-[#171513]">
          <MessageSquare className="h-4 w-4 text-[#E05A47]" />
          Send Feedback
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {([
            ['feature', 'Feature Idea'],
            ['bug', 'Bug Report'],
            ['pegpay', 'Pi / PegPay'],
            ['other', 'Other'],
          ] as [SupportSubmission['category'], string][]).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setCategory(id)}
              className={`min-h-[44px] rounded-xl text-xs font-semibold ${
                category === id
                  ? 'bg-[#171513] text-[#FAF8F5]'
                  : 'border border-[#E7E2DA] bg-[#FAF8F5] text-[#4C463F]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <label className="block">
          <span className="sr-only">Your feedback</span>
          <textarea
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Tell us what worked well or what we should fix next…"
            className="w-full rounded-2xl border border-[#E7E2DA] bg-[#FAF8F5] p-3 text-sm text-[#171513] placeholder:text-[#8B847B] focus:border-[#171513] focus:outline-none"
          />
        </label>

        <div className="flex gap-2">
          <button
            type="submit"
            className="flex min-h-[46px] flex-1 items-center justify-center rounded-xl bg-[#171513] px-4 text-xs font-bold text-[#FAF8F5]"
          >
            Submit Feedback
          </button>
          <button
            type="button"
            onClick={() => void handleCopyDiagnostic()}
            className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-[#D8D0C5] bg-[#FAF8F5] px-3 text-xs font-semibold text-[#171513]"
          >
            {copiedDiag ? <Check className="h-4 w-4 text-[#2A8C82]" /> : <Copy className="h-4 w-4" />}
            {copiedDiag ? 'Copied' : 'Info'}
          </button>
        </div>
      </form>

      {state.supportTickets.length > 0 && (
        <section className="rounded-3xl border border-[#E7E2DA] bg-white p-4 space-y-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#6B655E]">
            Your Recent Submissions ({state.supportTickets.length})
          </h2>
          {state.supportTickets.slice(0, 3).map((t) => (
            <div key={t.id} className="rounded-xl bg-[#FAF8F5] p-3 text-xs">
              <span className="font-bold uppercase text-[#2A8C82]">{t.category}</span>
              <p className="mt-1 text-[#171513]">{t.message}</p>
            </div>
          ))}
        </section>
      )}

      <section className="rounded-3xl border border-[#E7E2DA] bg-white p-4 space-y-3">
        <div className="flex items-center gap-2 text-sm font-bold text-[#171513]">
          <HelpCircle className="h-4 w-4 text-[#2A8C82]" />
          Quick Answers
        </div>
        <div className="space-y-3">
          {FAQS.map((f) => (
            <div key={f.q} className="space-y-1">
              <h3 className="text-xs font-bold text-[#171513]">{f.q}</h3>
              <p className="text-xs leading-relaxed text-[#6B655E]">{f.a}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="flex items-center gap-2 rounded-2xl border border-[#E7E2DA] bg-[#F5F1EA] px-4 py-3 text-[12px] text-[#5E5851]">
        <ShieldCheck className="h-4 w-4 shrink-0 text-[#2A8C82]" />
        <span>Independent software by DevWright Labs for the Pi ecosystem. Not affiliated with Pi Network.</span>
      </div>
    </div>
  );
}
