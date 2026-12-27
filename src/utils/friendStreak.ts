/**
 * Link-based friend streak. No server and no database: the invite/progress link carries
 * the sender's display name and the UTC dates they finished the daily run.
 * Shared streak = consecutive days (ending today or yesterday) that BOTH friends finished.
 */

export const FRIEND_STREAK_ORIGIN = 'https://shadeday-app.pages.dev';
export const FRIEND_STREAK_HASH_KEY = 'friendstreak';
export const FRIEND_STREAK_MAX_DAYS = 60;
export const FRIEND_STREAK_STORAGE_KEY = 'shadeday_friend_streak_v1';
export const FRIEND_STREAK_MAX_PAYLOAD = 1200;

export interface FriendStreakPayload {
  v: 1;
  n: string; // sender display name
  d: string[]; // UTC dates YYYY-MM-DD the sender completed
}

export interface FriendStreakPair {
  friendName: string;
  friendDates: string[];
  pairedAt: string;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function b64urlEncode(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function b64urlDecode(text: string): string | null {
  try {
    const b64 = text.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((text.length + 3) % 4);
    const bin = atob(b64);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

export function sanitizeName(name: string): string {
  return (name || '').replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, 24);
}

export function encodeFriendStreak(name: string, dates: string[]): string {
  const clean = [...new Set(dates.filter((d) => DATE_RE.test(d)))].sort().slice(-FRIEND_STREAK_MAX_DAYS);
  const payload: FriendStreakPayload = { v: 1, n: sanitizeName(name) || 'A friend', d: clean };
  return b64urlEncode(JSON.stringify(payload));
}

export type FriendStreakDecode = { ok: true; payload: FriendStreakPayload } | { ok: false; reason: string };

export function decodeFriendStreak(payload: string): FriendStreakDecode {
  const clean = (payload || '').trim();
  if (!clean || clean.length > FRIEND_STREAK_MAX_PAYLOAD || !/^[A-Za-z0-9_-]+$/.test(clean)) {
    return { ok: false, reason: 'This friend streak link is damaged. Ask your friend to send a new one.' };
  }
  const json = b64urlDecode(clean);
  if (!json) return { ok: false, reason: 'This friend streak link is damaged. Ask your friend to send a new one.' };
  try {
    const data = JSON.parse(json) as Partial<FriendStreakPayload>;
    if (data.v !== 1 || !Array.isArray(data.d)) {
      return { ok: false, reason: 'This friend streak link is not a ShadeDay friend streak.' };
    }
    const dates = [...new Set(data.d.filter((d): d is string => typeof d === 'string' && DATE_RE.test(d)))].sort().slice(-FRIEND_STREAK_MAX_DAYS);
    return { ok: true, payload: { v: 1, n: sanitizeName(typeof data.n === 'string' ? data.n : '') || 'A friend', d: dates } };
  } catch {
    return { ok: false, reason: 'This friend streak link is damaged. Ask your friend to send a new one.' };
  }
}

export function buildFriendStreakLink(payload: string, origin = FRIEND_STREAK_ORIGIN): string {
  return origin.replace(/\/+$/, '') + '/daily#' + FRIEND_STREAK_HASH_KEY + '=' + payload;
}

export function readFriendStreakFromHash(hash: string): string | null {
  const h = (hash || '').replace(/^#/, '');
  const params = new URLSearchParams(h);
  const value = params.get(FRIEND_STREAK_HASH_KEY);
  return value ? value : null;
}

function dayNumber(date: string): number {
  return Math.round(Date.parse(date + 'T00:00:00Z') / 86_400_000);
}

function fromDayNumber(n: number): string {
  return new Date(n * 86_400_000).toISOString().slice(0, 10);
}

export interface SharedStreakResult {
  streak: number;
  bothDoneToday: boolean;
  friendDoneToday: boolean;
  youDoneToday: boolean;
  status: string;
}

export function computeSharedStreak(myDates: string[], friendDates: string[], today: string): SharedStreakResult {
  const mine = new Set(myDates);
  const theirs = new Set(friendDates);
  const both = (d: string) => mine.has(d) && theirs.has(d);
  const todayN = dayNumber(today);
  const todayStr = fromDayNumber(todayN);
  const yesterday = fromDayNumber(todayN - 1);
  let cursor = both(todayStr) ? todayN : both(yesterday) ? todayN - 1 : null;
  let streak = 0;
  if (cursor !== null) {
    while (both(fromDayNumber(cursor))) {
      streak++;
      cursor--;
    }
  }
  const youDoneToday = mine.has(todayStr);
  const friendDoneToday = theirs.has(todayStr);
  let status: string;
  if (youDoneToday && friendDoneToday) status = 'You both finished today — streak safe!';
  else if (youDoneToday) status = 'You finished today. Send your progress link so your friend can update.';
  else if (friendDoneToday) status = 'Your friend finished today. Play today’s run to keep the streak.';
  else status = 'Neither of you has finished today yet.';
  return { streak, bothDoneToday: youDoneToday && friendDoneToday, friendDoneToday, youDoneToday, status };
}

export function loadFriendPair(storage: Pick<Storage, 'getItem'> | null = typeof localStorage !== 'undefined' ? localStorage : null): FriendStreakPair | null {
  try {
    const raw = storage?.getItem(FRIEND_STREAK_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<FriendStreakPair>;
    if (!parsed || typeof parsed.friendName !== 'string' || !Array.isArray(parsed.friendDates)) return null;
    return {
      friendName: sanitizeName(parsed.friendName) || 'A friend',
      friendDates: parsed.friendDates.filter((d) => typeof d === 'string' && DATE_RE.test(d)),
      pairedAt: typeof parsed.pairedAt === 'string' ? parsed.pairedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function saveFriendPair(pair: FriendStreakPair | null, storage: Pick<Storage, 'setItem' | 'removeItem'> | null = typeof localStorage !== 'undefined' ? localStorage : null): void {
  try {
    if (!pair) storage?.removeItem(FRIEND_STREAK_STORAGE_KEY);
    else storage?.setItem(FRIEND_STREAK_STORAGE_KEY, JSON.stringify(pair));
  } catch {
    // ignore
  }
}
