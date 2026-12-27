import { useEffect, useMemo, useState } from 'react';
import { Flame, Link2 } from 'lucide-react';
import {
  buildFriendStreakLink,
  computeSharedStreak,
  decodeFriendStreak,
  encodeFriendStreak,
  loadFriendPair,
  readFriendStreakFromHash,
  saveFriendPair,
  type FriendStreakPair,
} from '../utils/friendStreak';

interface FriendStreakCardProps {
  myDates: string[];
  today: string;
  defaultName: string;
}

export function FriendStreakCard({ myDates, today, defaultName }: FriendStreakCardProps) {
  const [pair, setPair] = useState<FriendStreakPair | null>(() => loadFriendPair());
  const [name, setName] = useState(defaultName || '');
  const [incoming, setIncoming] = useState<{ name: string; dates: string[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [manualLink, setManualLink] = useState<string | null>(null);

  useEffect(() => {
    const payload = readFriendStreakFromHash(window.location.hash);
    if (!payload) return;
    const decoded = decodeFriendStreak(payload);
    if (!decoded.ok) {
      setError(decoded.reason);
      return;
    }
    setIncoming({ name: decoded.payload.n, dates: decoded.payload.d });
  }, []);

  const shared = useMemo(
    () => (pair ? computeSharedStreak(myDates, pair.friendDates, today) : null),
    [pair, myDates, today],
  );

  function accept() {
    if (!incoming) return;
    const next: FriendStreakPair = { friendName: incoming.name, friendDates: incoming.dates, pairedAt: new Date().toISOString() };
    saveFriendPair(next);
    setPair(next);
    setIncoming(null);
    setMessage('Paired with ' + next.friendName + '. Send your progress link back so they can see the shared streak.');
    try {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    } catch {
      // ignore
    }
  }

  async function shareLink() {
    const link = buildFriendStreakLink(encodeFriendStreak(name || defaultName || 'A friend', myDates));
    setManualLink(null);
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: 'ShadeDay friend streak', text: 'Keep a daily ShadeDay streak with me', url: link });
        setMessage('Friend streak link shared.');
        return;
      } catch (err) {
        if ((err as { name?: string } | null)?.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(link);
      setMessage(pair ? 'Progress link copied — send it to ' + pair.friendName + '.' : 'Friend streak invite link copied.');
    } catch {
      setManualLink(link);
      setMessage('Copy the link below.');
    }
  }

  return (
    <section className="rounded-2xl border border-[#E7E2DA] bg-white p-4 space-y-3" data-testid="friend-streak">
      <div className="flex items-center gap-2">
        <Flame className="h-4 w-4 text-[#C2542D]" aria-hidden="true" />
        <h2 className="text-sm font-bold text-[#171513]">Friend Streak</h2>
      </div>

      {error && (
        <p className="rounded-xl border border-[#F1C9BE] bg-[#FFF4F0] p-3 text-xs font-semibold text-[#8A3A22]" role="alert" data-testid="friend-streak-error">
          {error}
        </p>
      )}

      {incoming && (
        <div className="rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] p-3 space-y-2" data-testid="friend-streak-incoming">
          <p className="text-xs text-[#171513]">
            <span className="font-bold">{incoming.name}</span> shared a friend streak with you ({incoming.dates.length} completed day{incoming.dates.length === 1 ? '' : 's'}).
            {pair && pair.friendName !== incoming.name ? ' Accepting replaces your current streak with ' + pair.friendName + '.' : ''}
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={accept} className="min-h-[44px] flex-1 rounded-xl bg-[#171513] text-xs font-bold text-[#FAF8F5]" data-testid="friend-streak-accept">
              {pair ? 'Update / accept' : 'Accept friend streak'}
            </button>
            <button type="button" onClick={() => setIncoming(null)} className="min-h-[44px] rounded-xl border border-[#E7E2DA] bg-white px-3 text-xs font-bold text-[#4C463F]">
              Dismiss
            </button>
          </div>
        </div>
      )}

      {pair && shared ? (
        <div className="space-y-2" data-testid="friend-streak-paired">
          <div className="flex items-center justify-between rounded-xl bg-[#FFF4EC] p-3">
            <div>
              <p className="text-xs font-semibold text-[#6B655E]">With {pair.friendName}</p>
              <p className="text-2xl font-extrabold text-[#C2542D] tabular-nums">{shared.streak} day{shared.streak === 1 ? '' : 's'}</p>
            </div>
            <div className="text-right text-xs text-[#4C463F]">
              <p>You today: {shared.youDoneToday ? 'Done' : 'Not yet'}</p>
              <p>{pair.friendName} today: {shared.friendDoneToday ? 'Done' : 'Not yet'}</p>
            </div>
          </div>
          <p className="text-xs font-semibold text-[#4C463F]" role="status">{shared.status}</p>
          <p className="text-xs text-[#6B655E]">Streaks count days you both finished. Exchange progress links after playing to keep both sides updated.</p>
        </div>
      ) : (
        !incoming && (
          <p className="text-xs text-[#6B655E]" data-testid="friend-streak-empty">
            Pair with one friend using a link. Your shared streak grows only on days you both finish the daily run.
          </p>
        )
      )}

      <label htmlFor="friend-streak-name" className="sr-only">Your display name for the friend streak</label>
      <input
        id="friend-streak-name"
        type="text"
        value={name}
        maxLength={24}
        onChange={(e) => setName(e.target.value)}
        placeholder="Your name (shown to your friend)"
        className="min-h-[44px] w-full rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-3 text-xs text-[#171513]"
      />
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => void shareLink()}
          data-testid="friend-streak-share"
          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#171513] px-3 text-xs font-bold text-[#FAF8F5]"
        >
          <Link2 className="h-4 w-4" aria-hidden="true" />
          {pair ? 'Send progress link' : 'Create invite link'}
        </button>
        {pair && (
          <button
            type="button"
            onClick={() => {
              saveFriendPair(null);
              setPair(null);
              setMessage('Friend streak removed from this device.');
            }}
            className="min-h-[44px] rounded-xl border border-[#E7E2DA] bg-white px-3 text-xs font-bold text-[#8A3A22]"
          >
            Unpair
          </button>
        )}
      </div>
      {manualLink && (
        <input readOnly value={manualLink} aria-label="Friend streak link" onFocus={(e) => e.currentTarget.select()} className="min-h-[44px] w-full min-w-0 rounded-xl border border-[#E7E2DA] bg-white px-3 text-xs" />
      )}
      <p className="min-h-[16px] text-xs font-semibold text-[#2F6B4F]" role="status" aria-live="polite">{message ?? ''}</p>
    </section>
  );
}
