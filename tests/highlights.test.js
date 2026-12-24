const test = require('node:test');
const assert = require('node:assert/strict');

const { energyPerSecond, usableRange, pickHighlights } = require('../scripts/highlights');

test('energyPerSecond turns s16le mono samples into one dB value per second', () => {
  const rate = 100;
  const pcm = Buffer.alloc(rate * 2 * 2);
  for (let i = rate; i < rate * 2; i += 1) pcm.writeInt16LE(16384, i * 2);
  const [quiet, loud] = energyPerSecond(pcm, rate);
  assert.equal(quiet, -90);
  assert.ok(Math.abs(loud - -6.02) < 0.01);
});

test('intro and outro are skipped only in videos of five minutes or more', () => {
  assert.deepEqual(usableRange(200), { from: 0, to: 200 });
  assert.deepEqual(usableRange(600), { from: 30, to: 582 });
  assert.deepEqual(usableRange(300), { from: 15, to: 290 });
  assert.deepEqual(usableRange(36000), { from: 240, to: 35880 });
});

test('one window per part, the loudest and least silent one, in time order', () => {
  const levels = new Array(120).fill(-60);
  levels.fill(-20, 10, 20);
  levels.fill(-12, 90, 100);
  const picks = pickHighlights(levels, { count: 2, windowSec: 10 });
  assert.deepEqual(picks.map((p) => [p.start, p.end]), [[10, 20], [90, 100]]);
  assert.equal(picks[0].speechShare, 1);
});

test('a video shorter than the requested windows returns what fits without overlap', () => {
  const picks = pickHighlights(new Array(15).fill(-20), { count: 4, windowSec: 10 });
  assert.deepEqual(picks.map((p) => [p.start, p.end]), [[0, 10]]);
});
