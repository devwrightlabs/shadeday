import { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Flame, HelpCircle, Layers, Palette, Sparkles, Ticket } from 'lucide-react';
import { BrandMark } from './BrandMark';
import { PiSessionUser } from '../utils/piAuth';

interface AppShellProps {
  children: ReactNode;
  user: PiSessionUser | null;
  streak: number;
  onSignIn: () => void;
}

const NAV_ITEMS = [
  { to: '/daily', label: 'Daily', icon: Flame },
  { to: '/studio', label: 'Studio', icon: Palette },
  { to: '/drops', label: 'Drops', icon: Sparkles },
  { to: '/passes', label: 'Passes', icon: Ticket },
  { to: '/support', label: 'Support', icon: HelpCircle },
];

export function AppShell({ children, user, streak, onSignIn }: AppShellProps) {
  const { pathname } = useLocation();
  const isHome = pathname === '/';

  return (
    <div className="min-h-dvh w-full bg-[#FAF8F5] text-[#171513] overflow-x-hidden">
      <div className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-[#E7E2DA] bg-[#FAF8F5]/95 px-4 py-3 backdrop-blur">
          <Link
            to="/"
            className="flex min-h-[44px] items-center gap-2.5 pr-2"
          >
            <BrandMark size={30} />
            <div className="leading-tight">
              <span className="block text-sm font-extrabold tracking-tight text-[#171513]">
                ShadeDay
              </span>
              <span className="block text-[12px] font-medium text-[#6B655E]">
                Color Memory &amp; Studio
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            {streak > 0 && (
              <span
                title="Daily Color Streak"
                className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-[#F0D3C8] bg-[#FFF4F0] px-2.5 text-xs font-bold text-[#C94432]"
              >
                <Flame className="h-3.5 w-3.5" />
                {streak}d
              </span>
            )}
            {user ? (
              <span className="inline-flex min-h-[34px] max-w-[126px] items-center gap-1 rounded-full border border-[#E7E2DA] bg-white px-2.5 text-xs font-semibold text-[#171513]">
                <Layers className="h-3.5 w-3.5 shrink-0 text-[#2A8C82]" />
                <span className="truncate">@{user.username}</span>
              </span>
            ) : !isHome ? (
              <button
                type="button"
                onClick={onSignIn}
                className="min-h-[44px] rounded-full bg-[#171513] px-3.5 text-xs font-semibold text-[#FAF8F5] active:scale-[0.98]"
              >
                Sign in with Pi
              </button>
            ) : null}
          </div>
        </header>

        {/* Main content */}
        <main className={`flex-1 px-4 pt-4 ${isHome ? 'pb-10' : 'pb-24'}`}>
          {children}
        </main>

        {/* Bottom mobile navigation (shown on all app tabs, hidden on landing page for clean focus) */}
        {!isHome && (
          <nav
            aria-label="Primary"
            className="fixed bottom-0 left-1/2 z-40 w-full max-w-[430px] -translate-x-1/2 border-t border-[#E7E2DA] bg-[#FAF8F5]/95 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1.5 backdrop-blur"
          >
            <ul className="grid grid-cols-5 gap-1">
              {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
                const active = pathname === to;
                return (
                  <li key={to}>
                    <Link
                      to={to}
                      className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[12px] font-semibold transition-colors ${
                        active
                          ? 'bg-[#171513] text-[#FAF8F5]'
                          : 'text-[#6B655E] hover:bg-[#EFEAE2]'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      <span>{label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        )}
      </div>
    </div>
  );
}
