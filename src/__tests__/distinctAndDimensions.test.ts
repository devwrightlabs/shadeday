import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { countCollapsedIndexPairs, findCollapsedPairs, resolveAllCollapsedPairs } from '../utils/colorBlindness.ts';
import { PALETTE_MAX_PIXELS, checkImageDimensions, readImageDimensions } from '../utils/imageDimensions.ts';

function pngHeader(width: number, height: number): Uint8Array {
  const b = new Uint8Array(32);
  b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  const dv = new DataView(b.buffer);
  dv.setUint32(16, width);
  dv.setUint32(20, height);
  return b;
}

function jpegHeader(width: number, height: number): Uint8Array {
  // SOI, APP0 (len 16), SOF0
  const b = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0xff, 0xc0, 0x00, 0x11, 0x08, (height >> 8) & 255, height & 255, (width >> 8) & 255, width & 255, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  return b;
}

describe('Image dimensions before decode', () => {
  it('reads PNG and JPEG headers', () => {
    assert.deepEqual(readImageDimensions(pngHeader(640, 480)), { width: 640, height: 480, format: 'png' });
    assert.deepEqual(readImageDimensions(jpegHeader(4032, 3024)), { width: 4032, height: 3024, format: 'jpeg' });
  });

  it('rejects huge images and accepts normal phone photos', () => {
    const huge = checkImageDimensions(pngHeader(30000, 30000));
    assert.equal(huge.ok, false);
    assert.match((huge as { reason: string }).reason, /too large/);
    const wide = checkImageDimensions(pngHeader(20000, 100));
    assert.equal(wide.ok, false);
    assert.equal(checkImageDimensions(jpegHeader(4032, 3024)).ok, true);
    assert.ok(12000 * 9000 > PALETTE_MAX_PIXELS);
    assert.equal(checkImageDimensions(pngHeader(12000, 9000)).ok, false);
    assert.equal(checkImageDimensions(new Uint8Array([1, 2, 3, 4])).ok, true);
  });
});

describe('Make them distinct resolves every clash', () => {
  const photo = ['#2CA02C', '#2CA02C', '#D62728', '#D62728', '#2CA02C'];

  it('clears the red/green photo palette in one step, including duplicate swatches', () => {
    assert.ok(findCollapsedPairs(photo).length > 0);
    const result = resolveAllCollapsedPairs(photo);
    assert.equal(result.resolved, true);
    assert.equal(countCollapsedIndexPairs(result.hexes), 0);
    assert.equal(findCollapsedPairs(result.hexes).length, 0);
    assert.ok(result.changes.length >= 1);
  });

  it('never changes locked swatches', () => {
    const locked = [false, false, true, true, false];
    const result = resolveAllCollapsedPairs(photo, locked);
    assert.equal(result.hexes[2], photo[2]);
    assert.equal(result.hexes[3], photo[3]);
  });

  it('leaves palettes without clashes unchanged', () => {
    const clean = ['#FFFFFF', '#F0F0F0', '#FF0000', '#00A000', '#0000FF'];
    const result = resolveAllCollapsedPairs(clean);
    assert.deepEqual(result.hexes, clean);
    assert.equal(result.changes.length, 0);
  });

  it('resolves random clashing palettes', () => {
    let seed = 7;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    let clashing = 0;
    for (let t = 0; t < 200; t++) {
      const p = Array.from({ length: 5 }, () => '#' + Math.floor(rnd() * 16777216).toString(16).padStart(6, '0').toUpperCase());
      if (countCollapsedIndexPairs(p) === 0) continue;
      clashing++;
      const r = resolveAllCollapsedPairs(p);
      assert.equal(r.resolved, true, 'unresolved ' + p.join(' '));
      assert.equal(findCollapsedPairs(r.hexes).length, 0);
    }
    assert.ok(clashing > 50);
  });
});
