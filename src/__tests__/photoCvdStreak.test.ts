import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { assignStudioRoles, extractPaletteFromPixels, validatePaletteImage } from '../utils/photoPalette.ts';
import { deltaE, findCollapsedPairs, simulateCvd, suggestDistinguishableFix } from '../utils/colorBlindness.ts';
import {
  buildFriendStreakLink,
  computeSharedStreak,
  decodeFriendStreak,
  encodeFriendStreak,
  readFriendStreakFromHash,
} from '../utils/friendStreak.ts';

describe('Palette from a photo', () => {
  it('validates photo files', () => {
    assert.equal(validatePaletteImage({ type: 'image/png', size: 100 }).ok, true);
    assert.equal(validatePaletteImage({ type: '', name: 'IMG_1.HEIC', size: 100 }).ok, true);
    assert.equal(validatePaletteImage({ type: 'application/pdf', name: 'a.pdf', size: 100 }).ok, false);
    assert.equal(validatePaletteImage({ type: 'image/jpeg', size: 30 * 1024 * 1024 }).ok, false);
    assert.equal(validatePaletteImage(null).ok, false);
  });

  it('extracts dominant colors from pixels deterministically', () => {
    const pixels = [];
    for (let i = 0; i < 50; i++) pixels.push({ r: 220, g: 40, b: 40 });
    for (let i = 0; i < 30; i++) pixels.push({ r: 30, g: 60, b: 200 });
    for (let i = 0; i < 20; i++) pixels.push({ r: 20, g: 160, b: 70 });
    for (let i = 0; i < 10; i++) pixels.push({ r: 245, g: 240, b: 230 });
    for (let i = 0; i < 5; i++) pixels.push({ r: 15, g: 15, b: 15 });
    const colors = extractPaletteFromPixels(pixels, 5);
    assert.equal(colors.length, 5);
    assert.equal(colors[0], '#DC2828');
    assert.deepEqual(colors, extractPaletteFromPixels(pixels, 5));
    assert.deepEqual(extractPaletteFromPixels([], 5), []);
  });

  it('assigns lightest to canvas and darkest to ink', () => {
    const roles = assignStudioRoles(['#DC2828', '#1E3CC8', '#14A046', '#F5F0E6', '#0F0F0F']);
    assert.equal(roles.length, 5);
    assert.equal(roles[0].hex, '#F5F0E6');
    assert.equal(roles[4].hex, '#0F0F0F');
    assert.equal(assignStudioRoles(['#123456']).length, 5);
  });
});

describe('Color-blindness preview', () => {
  it('leaves colors unchanged for normal vision and shifts red/green for deuteranopia', () => {
    assert.equal(simulateCvd('#ff0000', 'normal'), '#FF0000');
    const sim = simulateCvd('#FF0000', 'deuteranopia');
    assert.notEqual(sim, '#FF0000');
    assert.match(sim, /^#[0-9A-F]{6}$/);
    // Grays stay gray.
    const gray = simulateCvd('#808080', 'protanopia');
    const [r, g, b] = [gray.slice(1, 3), gray.slice(3, 5), gray.slice(5, 7)].map((h) => parseInt(h, 16));
    assert.ok(Math.abs(r - g) <= 2 && Math.abs(g - b) <= 2);
  });

  it('warns when red and green collapse and suggests a fix', () => {
    const warnings = findCollapsedPairs(['#D62728', '#2CA02C', '#FFFFFF']);
    assert.ok(warnings.some((w) => w.type === 'deuteranopia' || w.type === 'protanopia'));
    const w = warnings.find((x) => x.type === 'deuteranopia') ?? warnings[0];
    const fix = suggestDistinguishableFix(w.aHex, w.bHex, w.type);
    assert.ok(fix);
    assert.ok(deltaE(simulateCvd(w.aHex, w.type), simulateCvd(fix!, w.type)) >= 12);
    assert.equal(findCollapsedPairs(['#000000', '#FFFFFF']).length, 0);
  });
});

describe('Link-based friend streak', () => {
  it('round-trips a safe encoded payload and rejects damaged links', () => {
    const payload = encodeFriendStreak('<b>Maya</b>', ['2026-12-25', '2026-12-26', 'bad']);
    const decoded = decodeFriendStreak(payload);
    assert.equal(decoded.ok, true);
    if (!decoded.ok) return;
    assert.equal(decoded.payload.n, 'bMaya/b');
    assert.deepEqual(decoded.payload.d, ['2026-12-25', '2026-12-26']);
    const link = buildFriendStreakLink(payload);
    assert.ok(link.startsWith('https://shadeday-app.pages.dev/daily#friendstreak='));
    assert.equal(readFriendStreakFromHash(new URL(link).hash), payload);
    assert.equal(decodeFriendStreak('!!!').ok, false);
    assert.equal(decodeFriendStreak('').ok, false);
    assert.equal(decodeFriendStreak(encodeFriendStreak('x', []).slice(0, 3) + 'zz').ok, false);
  });

  it('counts only days both friends finished', () => {
    const me = ['2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27'];
    const friend = ['2026-12-25', '2026-12-26'];
    const r = computeSharedStreak(me, friend, '2026-12-27');
    assert.equal(r.streak, 2);
    assert.equal(r.youDoneToday, true);
    assert.equal(r.friendDoneToday, false);
    const both = computeSharedStreak(me, [...friend, '2026-12-27'], '2026-12-27');
    assert.equal(both.streak, 3);
    assert.equal(both.bothDoneToday, true);
    assert.equal(computeSharedStreak(['2026-12-20'], ['2026-12-20'], '2026-12-27').streak, 0);
  });
});
