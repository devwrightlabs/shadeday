import { SwatchItem } from './colorEngine';
import { CardThemeId } from './paletteExport';

export interface SavedDailyRun {
  dateStr: string;
  totalScore: number;
  rounds: {
    name: string;
    targetHex: string;
    guessHex: string;
    score: number;
    deltaE: number;
  }[];
  completedAt: string;
}

export interface SavedPalette {
  id: string;
  name: string;
  swatches: SwatchItem[];
  source: 'studio' | 'daily_drop' | 'daily_challenge';
  stampedDate?: string;
  createdAt: string;
}

export interface SentCreatorTip {
  id: string;
  creatorHandle: string;
  paletteTitle: string;
  piAmount: string;
  sentAt: string;
}

export interface SupportSubmission {
  id: string;
  category: 'bug' | 'feature' | 'pegpay' | 'other';
  message: string;
  createdAt: string;
}

export interface ShadeDayState {
  dailyRuns: Record<string, SavedDailyRun>;
  currentStreak: number;
  bestStreak: number;
  lastPlayedDate: string | null;
  entitlements: {
    palette_pack: boolean;
    archive_pass: boolean;
  };
  selectedTheme: CardThemeId;
  savedPalettes: SavedPalette[];
  claimedDrops: string[]; // UTC date strings
  sentTips: SentCreatorTip[];
  supportTickets: SupportSubmission[];
}

const STORAGE_KEY = 'shadeday_state_v1';

export function getDefaultState(): ShadeDayState {
  return {
    dailyRuns: {},
    currentStreak: 0,
    bestStreak: 0,
    lastPlayedDate: null,
    entitlements: {
      palette_pack: false,
      archive_pass: false,
    },
    selectedTheme: 'classic',
    savedPalettes: [],
    claimedDrops: [],
    sentTips: [],
    supportTickets: [],
  };
}

export function loadShadeDayState(): ShadeDayState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultState();
    const parsed = JSON.parse(raw) as Partial<ShadeDayState>;
    const def = getDefaultState();
    return {
      ...def,
      ...parsed,
      entitlements: {
        ...def.entitlements,
        ...(parsed.entitlements ?? {}),
      },
    };
  } catch {
    return getDefaultState();
  }
}

export function saveShadeDayState(state: ShadeDayState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

export function getEarnedStreakBadges(streak: number, isPiSignedIn: boolean): {
  chroma7: boolean;
  master30: boolean;
  verified: boolean;
} {
  return {
    chroma7: streak >= 7,
    master30: streak >= 30,
    verified: isPiSignedIn,
  };
}

export function recordDailyRun(state: ShadeDayState, run: SavedDailyRun): ShadeDayState {
  const alreadyPlayed = Boolean(state.dailyRuns[run.dateStr]);
  let currentStreak = state.currentStreak;
  let bestStreak = state.bestStreak;
  let lastPlayedDate = state.lastPlayedDate;

  if (!alreadyPlayed) {
    if (lastPlayedDate) {
      const prev = new Date(`${lastPlayedDate}T00:00:00Z`).getTime();
      const curr = new Date(`${run.dateStr}T00:00:00Z`).getTime();
      const diffDays = Math.round((curr - prev) / 86_400_000);
      if (diffDays === 1) currentStreak += 1;
      else if (diffDays > 1) currentStreak = 1;
    } else {
      currentStreak = 1;
    }
    bestStreak = Math.max(bestStreak, currentStreak);
    lastPlayedDate = run.dateStr;
  }

  return {
    ...state,
    dailyRuns: {
      ...state.dailyRuns,
      [run.dateStr]: run,
    },
    currentStreak,
    bestStreak,
    lastPlayedDate,
  };
}
