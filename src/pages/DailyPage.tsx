import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Award,
  Calendar,
  Check,
  Download,
  Flame,
  Lock,
  Palette,
  Play,
  Share2,
  SkipForward,
  Trophy,
} from 'lucide-react';
import {
  getDailyColors,
  getUtcDateString,
  HSB,
  hsbToHex,
  scoreColorMatch,
} from '../utils/colorEngine';
import {
  buildEmojiGridShare,
  shareEmojiGridResult,
  CARD_THEMES,
  CardThemeId,
  renderShareCardDataUrl,
} from '../utils/paletteExport';
import { PiSessionUser } from '../utils/piAuth';
import {
  getEarnedStreakBadges,
  SavedDailyRun,
  ShadeDayState,
} from '../utils/storage';
import { SuccessBanner } from '../components/StateViews';
import { FriendStreakCard } from '../components/FriendStreakCard';

interface DailyPageProps {
  user: PiSessionUser | null;
  state: ShadeDayState;
  onCompleteRun: (run: SavedDailyRun) => void;
  onSelectTheme: (theme: CardThemeId) => void;
  onSendToStudio: (hexes: string[], title: string) => void;
}

type Phase = 'ready' | 'memorize' | 'mix' | 'round_result' | 'summary';

const FRIENDS_BOARD = [
  { handle: '@maya_chroma', score: 45.8, streak: 12 },
  { handle: '@kofi_ink', score: 43.2, streak: 7 },
  { handle: '@lin_studio', score: 40.9, streak: 5 },
];

export function DailyPage({
  user,
  state,
  onCompleteRun,
  onSelectTheme,
  onSendToStudio,
}: DailyPageProps) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const todayStr = getUtcDateString();
  const requestedDate = params.get('date') || todayStr;
  const challengeScore = params.get('challenge');

  const isToday = requestedDate === todayStr;
  const canPlayArchive = isToday || requestedDate === getUtcDateString(-1) || state.entitlements.archive_pass;
  const activeDate = canPlayArchive ? requestedDate : todayStr;

  const targetColors = useMemo(() => getDailyColors(activeDate), [activeDate]);
  const existingRun = state.dailyRuns[activeDate];

  const [phase, setPhase] = useState<Phase>(existingRun ? 'summary' : 'ready');
  const [hardMode, setHardMode] = useState(false);
  const [roundIdx, setRoundIdx] = useState(0);
  const [countdown, setCountdown] = useState(3);
  const [guessHsb, setGuessHsb] = useState<HSB>({ h: 180, s: 50, b: 55 });
  const [completedRounds, setCompletedRounds] = useState<SavedDailyRun['rounds']>(
    existingRun ? existingRun.rounds : []
  );
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedEmoji, setCopiedEmoji] = useState(false);
  const [sharedResult, setSharedResult] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    const saved = state.dailyRuns[activeDate];
    if (saved) {
      setCompletedRounds(saved.rounds);
      setPhase('summary');
    } else {
      setCompletedRounds([]);
      setRoundIdx(0);
      setPhase('ready');
    }
  }, [activeDate, state.dailyRuns]);

  useEffect(() => {
    if (phase !== 'memorize') return;
    if (countdown <= 0) {
      setPhase('mix');
      return;
    }
    const timer = window.setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [phase, countdown]);

  const currentTarget = targetColors[roundIdx];
  const guessHex = hsbToHex(guessHsb);
  const badges = getEarnedStreakBadges(state.currentStreak, Boolean(user));

  const startRound = (index: number) => {
    setRoundIdx(index);
    setGuessHsb({ h: 180, s: 50, b: 55 });
    setCountdown(hardMode && state.entitlements.archive_pass ? 2 : 3);
    setPhase('memorize');
  };

  const handleLockShade = () => {
    const res = scoreColorMatch(currentTarget.hex, guessHex);
    const nextRound = {
      name: currentTarget.name,
      targetHex: currentTarget.hex,
      guessHex,
      score: res.score,
      deltaE: res.deltaE,
    };
    setCompletedRounds((prev) => [...prev, nextRound]);
    setPhase('round_result');
  };

  const handleNextAfterResult = () => {
    if (roundIdx + 1 < targetColors.length) {
      startRound(roundIdx + 1);
    } else {
      const totalScore = Math.round(completedRounds.reduce((acc, r) => acc + r.score, 0) * 10) / 10;
      const run: SavedDailyRun = {
        dateStr: activeDate,
        totalScore,
        rounds: completedRounds,
        completedAt: new Date().toISOString(),
      };
      onCompleteRun(run);
      setPhase('summary');
      setStatusMsg('Daily run saved offline & added to your streak.');
    }
  };

  const totalScore = useMemo(
    () => Math.round(completedRounds.reduce((acc, r) => acc + r.score, 0) * 10) / 10,
    [completedRounds]
  );

  const handleDownloadShareCard = () => {
    const url = renderShareCardDataUrl({
      dateStr: activeDate,
      totalScore,
      rounds: completedRounds,
      themeId: state.selectedTheme,
      streakCount: state.currentStreak,
      piUsername: user?.username ?? null,
    });
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = `shadeday-${activeDate}.png`;
    a.click();
    setStatusMsg('PNG share card downloaded.');
  };

  const handleCopyChallenge = async () => {
    const origin = window.location.origin;
    const shareUrl = `${origin}/daily?date=${activeDate}&challenge=${totalScore.toFixed(1)}`;
    const text = `ShadeDay ${activeDate}: I scored ${totalScore.toFixed(1)}/50 on today’s 5-color memory puzzle! Can you beat it? ${shareUrl}`;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // clipboard fallback
    }
    setCopiedLink(true);
    setStatusMsg('Friend challenge link copied — works outside Pi Browser too!');
    setTimeout(() => setCopiedLink(false), 2000);
  };


  const handleCopyEmojiGrid = async () => {
    const text = buildEmojiGridShare({
      dateStr: activeDate,
      totalScore,
      rounds: completedRounds,
    });
    let copied = false;
    try {
      await navigator.clipboard.writeText(text);
      copied = true;
    } catch {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.left = '-9999px';
      document.body.appendChild(area);
      area.select();
      try {
        copied = document.execCommand('copy');
      } catch {
        copied = false;
      }
      area.remove();
    }
    if (!copied) {
      setStatusMsg('Could not copy the emoji grid. Try again.');
      return;
    }
    setCopiedEmoji(true);
    setStatusMsg('Emoji grid copied.');
    setTimeout(() => setCopiedEmoji(false), 2000);
  };


  const handleShareResult = async () => {
    const text = buildEmojiGridShare({
      dateStr: activeDate,
      totalScore,
      rounds: completedRounds,
    });
    const outcome = await shareEmojiGridResult(text);
    if (outcome === 'cancelled') return;
    if (outcome === 'failed') {
      setStatusMsg('Could not share the result. Try Copy Emoji Grid.');
      return;
    }
    setSharedResult(true);
    setStatusMsg(outcome === 'shared' ? 'Result shared.' : 'Emoji grid copied.');
    setTimeout(() => setSharedResult(false), 2000);
  };

  const handleOpenInStudio = () => {
    onSendToStudio(
      targetColors.map((c) => c.hex),
      `Daily ${activeDate}`
    );
    navigate('/studio');
  };

  const pastDates = [-1, -2, -3, -4].map((d) => getUtcDateString(d));

  return (
    <div className="space-y-4">
      {challengeScore && (
        <div className="rounded-2xl border border-[#F0D3C8] bg-[#FFF4F0] px-4 py-3 text-xs text-[#7A2016]">
          <span className="font-bold">Friend Challenge:</span> Beat their score of{' '}
          <span className="font-extrabold">{challengeScore}/50</span> on {activeDate}!
        </div>
      )}

      {statusMsg && <SuccessBanner message={statusMsg} />}

      {/* Main Daily Challenge Card */}
      <section className="rounded-3xl border border-[#E7E2DA] bg-white p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-[12px] font-bold uppercase tracking-wider text-[#6B655E]">
              {isToday ? 'Today’s 5-Color Puzzle' : `Archive · ${activeDate}`}
            </p>
            <h1 className="text-lg font-extrabold text-[#171513]">
              {phase === 'summary' ? `Score: ${totalScore.toFixed(1)} / 50` : `Shade ${roundIdx + 1} of 5`}
            </h1>
          </div>
          <span className="rounded-full bg-[#F4EFE7] px-3 py-1 text-xs font-semibold text-[#4C463F]">
            {activeDate} UTC
          </span>
        </div>

        {/* Progress dots */}
        <div className="grid grid-cols-5 gap-1.5">
          {targetColors.map((c, idx) => {
            const done = completedRounds[idx];
            return (
              <div
                key={c.index}
                className="h-2.5 rounded-full transition-colors"
                style={{
                  backgroundColor: done
                    ? done.targetHex
                    : idx === roundIdx && phase !== 'ready'
                      ? '#171513'
                      : '#EAE4DC',
                }}
              />
            );
          })}
        </div>

        {/* PHASE: READY */}
        {phase === 'ready' && (
          <div className="space-y-4 pt-1">
            <p className="text-sm leading-relaxed text-[#5E5851]">
              You’ll see each color for <strong className="text-[#171513]">{hardMode ? '2' : '3'} seconds</strong>, then rebuild it from memory with Hue, Saturation, and Brightness sliders. Scored out of 50 by perceptual CIE Lab distance.
            </p>

            <div className="flex items-center justify-between rounded-2xl border border-[#E7E2DA] bg-[#FAF8F5] px-3.5 py-2.5">
              <div>
                <p className="text-xs font-bold text-[#171513]">2-Second Hard Eye Timer</p>
                <p className="text-[12px] text-[#6B655E]">
                  {state.entitlements.archive_pass
                    ? 'Unlocked with Archive & Practice Pass'
                    : 'Included in Archive & Practice Pass'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!state.entitlements.archive_pass) {
                    navigate('/passes');
                    return;
                  }
                  setHardMode((v) => !v);
                }}
                className={`min-h-[44px] rounded-xl px-3 text-xs font-bold ${
                  hardMode
                    ? 'bg-[#E05A47] text-white'
                    : 'border border-[#D8D0C5] bg-white text-[#171513]'
                }`}
              >
                {state.entitlements.archive_pass ? (hardMode ? '2s ON' : '3s Normal') : 'Unlock'}
              </button>
            </div>

            <button
              type="button"
              onClick={() => startRound(0)}
              className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#171513] px-5 text-sm font-bold text-[#FAF8F5] active:scale-[0.99]"
            >
              <Play className="h-4 w-4 fill-current" />
              Start Today’s 5-Color Run
            </button>
          </div>
        )}

        {/* PHASE: MEMORIZE */}
        {phase === 'memorize' && currentTarget && (
          <div className="space-y-4">
            <div
              className="flex h-52 w-full flex-col items-center justify-center rounded-2xl border border-black/10 p-4 text-center shadow-inner transition-colors"
              style={{ backgroundColor: currentTarget.hex }}
            >
              <span className="rounded-full bg-black/45 px-3 py-1 text-xs font-bold text-white backdrop-blur">
                Memorize · {countdown}s
              </span>
              <p className="mt-3 rounded-xl bg-black/40 px-3 py-1 text-sm font-bold text-white backdrop-blur">
                {currentTarget.name}
              </p>
              <p className="mt-1 rounded-lg bg-black/30 px-2.5 py-0.5 text-[12px] text-white/95">
                {currentTarget.note}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setPhase('mix')}
              className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#D8D0C5] bg-[#FAF8F5] text-xs font-bold text-[#171513]"
            >
              <SkipForward className="h-4 w-4" />
              I’ve got it — mix now
            </button>
          </div>
        )}

        {/* PHASE: MIX */}
        {phase === 'mix' && currentTarget && (
          <div className="space-y-4">
            <div
              className="flex h-40 w-full flex-col items-center justify-end rounded-2xl border border-black/10 p-3 shadow-inner"
              style={{ backgroundColor: guessHex }}
            >
              <span className="rounded-full bg-black/50 px-3 py-1 font-mono text-xs font-bold text-white backdrop-blur">
                Your Mix · {guessHex}
              </span>
            </div>

            {/* Tactile HSB Sliders */}
            <div className="space-y-3">
              <label className="block space-y-1">
                <div className="flex justify-between text-xs font-semibold text-[#4C463F]">
                  <span>Hue</span>
                  <span className="font-mono">{guessHsb.h}°</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={360}
                  value={guessHsb.h}
                  onChange={(e) => setGuessHsb((p) => ({ ...p, h: Number(e.target.value) }))}
                  className="shade-slider"
                  style={{
                    background:
                      'linear-gradient(to right, #ff3b30, #ffcc00, #34c759, #00c7be, #007aff, #af52de, #ff3b30)',
                  }}
                />
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between text-xs font-semibold text-[#4C463F]">
                  <span>Saturation</span>
                  <span className="font-mono">{guessHsb.s}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={guessHsb.s}
                  onChange={(e) => setGuessHsb((p) => ({ ...p, s: Number(e.target.value) }))}
                  className="shade-slider"
                  style={{
                    background: `linear-gradient(to right, ${hsbToHex({ h: guessHsb.h, s: 0, b: guessHsb.b })}, ${hsbToHex({ h: guessHsb.h, s: 100, b: guessHsb.b })})`,
                  }}
                />
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between text-xs font-semibold text-[#4C463F]">
                  <span>Brightness</span>
                  <span className="font-mono">{guessHsb.b}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={guessHsb.b}
                  onChange={(e) => setGuessHsb((p) => ({ ...p, b: Number(e.target.value) }))}
                  className="shade-slider"
                  style={{
                    background: `linear-gradient(to right, #000000, ${hsbToHex({ h: guessHsb.h, s: guessHsb.s, b: 100 })})`,
                  }}
                />
              </label>
            </div>

            <button
              type="button"
              onClick={handleLockShade}
              className="flex min-h-[50px] w-full items-center justify-center rounded-2xl bg-[#171513] px-5 text-sm font-bold text-[#FAF8F5] active:scale-[0.99]"
            >
              Lock Shade ({roundIdx + 1}/5)
            </button>
          </div>
        )}

        {/* PHASE: ROUND RESULT */}
        {phase === 'round_result' && completedRounds[roundIdx] && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <div
                  className="h-28 rounded-2xl border border-black/10"
                  style={{ backgroundColor: completedRounds[roundIdx].targetHex }}
                />
                <p className="text-xs font-bold text-[#171513]">Target</p>
                <p className="font-mono text-[12px] text-[#6B655E]">
                  {completedRounds[roundIdx].targetHex}
                </p>
              </div>
              <div className="space-y-1.5">
                <div
                  className="h-28 rounded-2xl border border-black/10"
                  style={{ backgroundColor: completedRounds[roundIdx].guessHex }}
                />
                <p className="text-xs font-bold text-[#171513]">Your Mix</p>
                <p className="font-mono text-[12px] text-[#6B655E]">
                  {completedRounds[roundIdx].guessHex}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-2xl bg-[#F4EFE7] px-4 py-3">
              <div>
                <p className="text-xs font-semibold text-[#5E5851]">
                  {completedRounds[roundIdx].name}
                </p>
                <p className="text-[12px] text-[#6B655E]">
                  CIE Lab ΔE: {completedRounds[roundIdx].deltaE}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xl font-extrabold text-[#171513]">
                  {completedRounds[roundIdx].score.toFixed(1)}/10
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleNextAfterResult}
              className="flex min-h-[50px] w-full items-center justify-center rounded-2xl bg-[#171513] px-5 text-sm font-bold text-[#FAF8F5] active:scale-[0.99]"
            >
              {roundIdx + 1 < 5 ? `Next Color (${roundIdx + 2}/5)` : 'Reveal Daily Score Card'}
            </button>
          </div>
        )}

        {/* PHASE: SUMMARY */}
        {phase === 'summary' && (
          <div className="space-y-4">
            <div className="space-y-2">
              {completedRounds.map((r, i) => (
                <div
                  key={i}
                  className="flex items-center gap-2.5 rounded-2xl border border-[#EAE4DC] bg-[#FAF8F5] p-2.5"
                >
                  <div className="flex shrink-0 gap-1">
                    <div
                      className="h-10 w-10 rounded-xl border border-black/10"
                      style={{ backgroundColor: r.targetHex }}
                      title={`Target ${r.targetHex}`}
                    />
                    <div
                      className="h-10 w-10 rounded-xl border border-black/10"
                      style={{ backgroundColor: r.guessHex }}
                      title={`Guess ${r.guessHex}`}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold text-[#171513]">{r.name}</p>
                    <p className="font-mono text-[12px] text-[#6B655E]">
                      {r.targetHex} → {r.guessHex}
                    </p>
                  </div>
                  <span className="text-sm font-extrabold text-[#171513]">
                    {r.score.toFixed(1)}
                  </span>
                </div>
              ))}
            </div>

            {/* Cosmetic Share Card Frame Picker (Palette Pack) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#171513]">Share Card Frame</span>
                {!state.entitlements.palette_pack && (
                  <Link to="/passes" className="inline-flex min-h-[44px] items-center text-[12px] font-semibold text-[#C94432]">
                    Unlock 4 frames in Palette Pack →
                  </Link>
                )}
              </div>
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {CARD_THEMES.map((t) => {
                  const locked = t.premium && !state.entitlements.palette_pack;
                  const active = state.selectedTheme === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        if (locked) {
                          navigate('/passes');
                          return;
                        }
                        onSelectTheme(t.id);
                      }}
                      className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold ${
                        active
                          ? 'border-[#171513] bg-[#171513] text-[#FAF8F5]'
                          : 'border-[#E7E2DA] bg-white text-[#171513]'
                      }`}
                    >
                      <span
                        className="h-3.5 w-3.5 rounded-full border border-black/15"
                        style={{ backgroundColor: t.bg }}
                      />
                      <span>{t.name}</span>
                      {locked && <Lock className="h-3 w-3 opacity-70" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleDownloadShareCard}
                className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl bg-[#171513] px-3 text-xs font-bold text-[#FAF8F5]"
              >
                <Download className="h-4 w-4" />
                Download PNG
              </button>
              <button
                type="button"
                onClick={() => void handleCopyChallenge()}
                className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-[#D8D0C5] bg-[#FAF8F5] px-3 text-xs font-bold text-[#171513]"
              >
                {copiedLink ? <Check className="h-4 w-4 text-[#2A8C82]" /> : <Share2 className="h-4 w-4" />}
                {copiedLink ? 'Copied!' : 'Challenge Friend'}
              </button>
            </div>

            <button
              type="button"
              onClick={handleOpenInStudio}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-[#BFE2DB] bg-[#EFFAF7] px-4 text-xs font-bold text-[#165C52]"
            >
              <Palette className="h-4 w-4" />
              Open Today’s 5 Shades in Contrast Studio
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => void handleShareResult()}
                className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl bg-[#171513] px-3 text-xs font-bold text-[#FAF8F5]"
              >
                {sharedResult ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}
                {sharedResult ? 'Shared' : 'Share Result'}
              </button>
              <button
                type="button"
                onClick={() => void handleCopyEmojiGrid()}
                className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-[#D8D0C5] bg-white px-3 text-xs font-bold text-[#171513]"
              >
                {copiedEmoji ? <Check className="h-4 w-4 text-[#2A8C82]" /> : <Share2 className="h-4 w-4" />}
                {copiedEmoji ? 'Copied' : 'Copy Emoji Grid'}
              </button>
            </div>
          </div>
        )}
      </section>

      <FriendStreakCard
        myDates={Object.keys(state.dailyRuns)}
        today={todayStr}
        defaultName={user?.username ? '@' + user.username : ''}
      />

      {/* Pi-Verified Creative Practice Streak Badges */}
      <section className="rounded-2xl border border-[#E7E2DA] bg-white p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Flame className="h-4 w-4 text-[#E05A47]" />
            <h2 className="text-sm font-bold text-[#171513]">Pi-Verified Streak Badges</h2>
          </div>
          <span className="text-xs font-bold text-[#6B655E]">
            {state.currentStreak}d current · {state.bestStreak}d best
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div
            className={`rounded-xl border p-3 ${
              badges.chroma7
                ? 'border-[#2A8C82] bg-[#EFFAF7]'
                : 'border-[#EAE4DC] bg-[#FAF8F5]'
            }`}
          >
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#171513]">
              <Award className="h-4 w-4 text-[#2A8C82]" />
              7-Day Chroma Habit
            </div>
            <p className="mt-1 text-[12px] text-[#6B655E]">
              {badges.chroma7 ? 'Unlocked · Stamped on PNG card' : `${Math.min(state.currentStreak, 7)}/7 days completed`}
            </p>
          </div>
          <div
            className={`rounded-xl border p-3 ${
              badges.master30
                ? 'border-[#B87D14] bg-[#FDF6E7]'
                : 'border-[#EAE4DC] bg-[#FAF8F5]'
            }`}
          >
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#171513]">
              <Award className="h-4 w-4 text-[#B87D14]" />
              30-Day Master Eye
            </div>
            <p className="mt-1 text-[12px] text-[#6B655E]">
              {badges.master30 ? 'Unlocked · Gold seal active' : `${Math.min(state.currentStreak, 30)}/30 days completed`}
            </p>
          </div>
        </div>
      </section>

      {/* Friends Leaderboard (Scores only — zero stakes/wagering) */}
      <section className="rounded-2xl border border-[#E7E2DA] bg-white p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Trophy className="h-4 w-4 text-[#B87D14]" />
            <h2 className="text-sm font-bold text-[#171513]">Friends Scoreboard</h2>
          </div>
          <span className="text-[12px] text-[#6B655E]">Pure skill · no stakes</span>
        </div>
        <div className="divide-y divide-[#F0EBE3]">
          {FRIENDS_BOARD.map((f, idx) => (
            <div key={f.handle} className="flex items-center justify-between py-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#F4EFE7] font-bold text-[#4C463F]">
                  {idx + 1}
                </span>
                <span className="font-semibold text-[#171513]">{f.handle}</span>
                <span className="text-[12px] text-[#6B655E]">{f.streak}d</span>
              </div>
              <span className="font-mono font-bold text-[#171513]">{f.score.toFixed(1)}/50</span>
            </div>
          ))}
          {existingRun && (
            <div className="flex items-center justify-between py-2 text-xs bg-[#FAF8F5] -mx-2 px-2 rounded-lg">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#171513] font-bold text-[#FAF8F5]">
                  ★
                </span>
                <span className="font-bold text-[#171513]">
                  {user ? `@${user.username}` : 'You (Guest)'}
                </span>
              </div>
              <span className="font-mono font-extrabold text-[#E05A47]">
                {existingRun.totalScore.toFixed(1)}/50
              </span>
            </div>
          )}
        </div>
      </section>

      {/* Historical Archive */}
      <section className="rounded-2xl border border-[#E7E2DA] bg-white p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-[#2A8C82]" />
            <h2 className="text-sm font-bold text-[#171513]">Past Daily Archive</h2>
          </div>
          {!state.entitlements.archive_pass && (
            <Link to="/passes" className="inline-flex min-h-[44px] items-center text-[12px] font-semibold text-[#C94432]">
              Unlock full archive →
            </Link>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2">
          {pastDates.map((d, i) => {
            const locked = i > 0 && !state.entitlements.archive_pass;
            const done = state.dailyRuns[d];
            return (
              <button
                key={d}
                type="button"
                onClick={() => {
                  if (locked) navigate('/passes');
                  else navigate(`/daily?date=${d}`);
                }}
                className="flex min-h-[46px] items-center justify-between rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-3 text-left text-xs font-semibold text-[#171513]"
              >
                <span>{d}</span>
                {locked ? (
                  <Lock className="h-3.5 w-3.5 text-[#6B655E]" />
                ) : done ? (
                  <span className="font-mono text-[12px] text-[#2A8C82]">{done.totalScore}/50</span>
                ) : (
                  <span className="text-[12px] text-[#6B655E]">Play</span>
                )}
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
