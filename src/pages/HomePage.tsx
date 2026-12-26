import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Eye, Flame, Palette, ShieldCheck, Sparkles } from 'lucide-react';
import { getDailyColors, getUtcDateString } from '../utils/colorEngine';
import { PiSessionUser } from '../utils/piAuth';

interface HomePageProps {
  user: PiSessionUser | null;
  onSignIn: () => Promise<void>;
  signingIn: boolean;
}

export function HomePage({ user, onSignIn, signingIn }: HomePageProps) {
  const navigate = useNavigate();
  const todayStr = getUtcDateString();
  const todayColors = getDailyColors(todayStr);

  const handlePrimaryAuth = async () => {
    if (user) {
      navigate('/daily');
      return;
    }
    await onSignIn();
    navigate('/daily');
  };

  return (
    <div className="space-y-6">
      {/* Problem-first Hero */}
      <section className="rounded-3xl border border-[#E7E2DA] bg-white p-5 shadow-xs space-y-4">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#F4EFE7] px-3 py-1 text-[12px] font-semibold text-[#4C463F]">
          <Flame className="h-3.5 w-3.5 text-[#E05A47]" />
          Today’s 5-Color Drop · {todayStr} UTC
        </div>

        <div className="space-y-2">
          <h1 className="text-[26px] font-extrabold leading-[1.12] tracking-tight text-[#171513]">
            Palettes look great as swatches — then fail in real UI &amp; lighting.
          </h1>
          <p className="text-sm leading-relaxed text-[#5E5851]">
            Train your color eye in 60 seconds a day, test live WCAG contrast on real mobile cards, rooms &amp; outfits, and save palettes offline without paywalled basics.
          </p>
        </div>

        {/* Live deterministic daily swatch strip */}
        <div className="space-y-1.5">
          <div className="grid grid-cols-5 gap-1.5" aria-label="Today's 5 daily color hints">
            {todayColors.map((c) => (
              <div
                key={c.index}
                className="h-14 rounded-2xl border border-black/10 shadow-inner"
                style={{ backgroundColor: c.hex }}
                title={c.name}
              />
            ))}
          </div>
          <p className="text-[12px] text-[#6B655E]">
            Same 5 colors worldwide at 00:00 UTC · Scored by perceptual CIE Lab accuracy
          </p>
        </div>

        {/* Single primary Sign in with Pi button */}
        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            onClick={() => void handlePrimaryAuth()}
            disabled={signingIn}
            className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#171513] px-5 text-sm font-bold text-[#FAF8F5] shadow-sm active:scale-[0.99] disabled:opacity-60"
          >
            <span>
              {user
                ? 'Open Today’s Challenge'
                : signingIn
                  ? 'Connecting with Pi…'
                  : 'Sign in with Pi'}
            </span>
            <ArrowRight className="h-4 w-4" />
          </button>

          {/* Pi Browser Escape-Hatch for friends & guests */}
          <div className="text-center">
            <Link
              to="/daily"
              className="inline-flex min-h-[44px] items-center justify-center px-3 text-xs font-semibold text-[#5E5851] underline decoration-[#D4CCC0] underline-offset-4 hover:text-[#171513]"
            >
              Try today’s 5-color puzzle as a guest
            </Link>
          </div>
        </div>
      </section>

      {/* 3 Concrete Problems Solved */}
      <section className="space-y-2.5">
        <h2 className="px-1 text-xs font-bold uppercase tracking-wider text-[#6B655E]">
          Built for real creators &amp; daily players
        </h2>

        <div className="rounded-2xl border border-[#E7E2DA] bg-white p-4 flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF1EE] text-[#E05A47]">
            <Eye className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-[#171513]">60-Second Daily Color Memory</h3>
            <p className="text-xs leading-relaxed text-[#6B655E] mt-0.5">
              Study each shade for 3 seconds, mix it back with Hue, Saturation &amp; Brightness sliders, and share a crisp PNG score card with friends anywhere.
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E7E2DA] bg-white p-4 flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EDF7F5] text-[#2A8C82]">
            <Palette className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-[#171513]">WCAG Contrast &amp; Lighting Studio</h3>
            <p className="text-xs leading-relaxed text-[#6B655E] mt-0.5">
              1-tap harmony generator with live WCAG 2.2 AA/AAA Auto-Fix, UI/Room/Outfit mockups, offline local saves, and free CSS/Tailwind/PNG exports.
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E7E2DA] bg-white p-4 flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FDF6E7] text-[#B87D14]">
            <Sparkles className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-[#171513]">Pi-Stamped Drops &amp; Creator Tips</h3>
            <p className="text-xs leading-relaxed text-[#6B655E] mt-0.5">
              Collect daily Pi-stamped palettes, earn 7-day &amp; 30-day Pi-verified streaks, and tip community palette creators directly in Pi via PegPay.
            </p>
          </div>
        </div>
      </section>

      {/* Non-custodial trust bar & quick links */}
      <footer className="rounded-2xl border border-[#E7E2DA] bg-[#F5F1EA] p-4 space-y-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#171513]">
          <ShieldCheck className="h-4 w-4 text-[#2A8C82] shrink-0" />
          <span>Strictly non-custodial · Pi Auth only · Powered by PegPay</span>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-[#5E5851]">
          <Link to="/studio" className="min-h-[44px] min-w-[44px] px-1 inline-flex items-center justify-center hover:text-[#171513]">Studio</Link>
          <Link to="/drops" className="min-h-[44px] min-w-[44px] px-1 inline-flex items-center justify-center hover:text-[#171513]">Daily Drops</Link>
          <Link to="/passes" className="min-h-[44px] min-w-[44px] px-1 inline-flex items-center justify-center hover:text-[#171513]">Pi Passes</Link>
          <Link to="/support" className="min-h-[44px] min-w-[44px] px-1 inline-flex items-center justify-center hover:text-[#171513]">Support</Link>
        </div>
        <p className="flex items-center gap-1.5 text-[12px] text-[#6B655E]">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#2A8C82]" />
          Independent software by DevWright Labs. Not affiliated with Pi Network.
        </p>
      </footer>
    </div>
  );
}
