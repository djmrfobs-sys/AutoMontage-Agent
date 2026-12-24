#!/usr/bin/env node
// Дешёвый предфильтр длинных роликов: громкие «живые» окна по энергии звука, без нейросети.
// Агент читает транскрипт только этих окон и выбирает из них – а не весь часовой текст.
const fs = require('node:fs');
const { spawnSync } = require('node:child_process');

const { finiteNumber, optionValue } = require('./build-options');
const { configureMediaToolPath } = require('./env');
const { hostPath } = require('./process');
const { collectWords } = require('./tighten');
const { normalizeWordTimings } = require('./transcript-words');

const RATE = 8000;
const FLOOR_DB = -90;
const SILENCE_DB = -40;
const LONG_SEC = 300;

function energyPerSecond(pcm, rate = RATE) {
  const samples = Math.floor(pcm.length / 2);
  const levels = [];
  for (let start = 0; start < samples; start += rate) {
    const end = Math.min(samples, start + rate);
    let sum = 0;
    for (let i = start; i < end; i += 1) sum += (pcm.readInt16LE(i * 2) / 32768) ** 2;
    const rms = Math.sqrt(sum / (end - start));
    levels.push(rms > 0 ? Math.max(FLOOR_DB, 20 * Math.log10(rms)) : FLOOR_DB);
  }
  return levels;
}

// В длинных роликах начало и конец обычно заставка, реклама и титры: правило по положению,
// а не распознавание – вставки в середине оно не видит.
function usableRange(duration) {
  if (duration < LONG_SEC) return { from: 0, to: duration };
  const head = Math.min(240, Math.max(15, duration * 0.05));
  const tail = Math.min(120, Math.max(10, duration * 0.03));
  return { from: Math.round(head), to: Math.round(duration - tail) };
}

function scoreWindow(levels, start, windowSec) {
  const part = levels.slice(start, start + windowSec);
  const speech = part.filter((db) => db > SILENCE_DB);
  const share = speech.length / part.length;
  const loudness = speech.length ? speech.reduce((sum, db) => sum + db, 0) / speech.length : FLOOR_DB;
  return { score: (loudness - FLOOR_DB) * share, speechShare: share };
}

// Диапазон делится на count частей, в каждой берётся лучшее окно: клипы не слипаются в одном месте.
function pickHighlights(levels, { count = 4, windowSec = 45 } = {}) {
  const { from, to } = usableRange(levels.length);
  const window = Math.min(windowSec, to - from);
  if (window <= 0) return [];
  const parts = Math.max(1, Math.min(count, Math.floor((to - from) / window)));
  const size = (to - from) / parts;
  const picks = [];
  for (let part = 0; part < parts; part += 1) {
    const first = Math.ceil(from + part * size);
    const last = Math.floor(from + (part + 1) * size) - window;
    let best = null;
    for (let start = first; start <= last; start += 1) {
      const scored = scoreWindow(levels, start, window);
      if (!best || scored.score > best.score) best = { start, end: start + window, ...scored };
    }
    if (best) picks.push(best);
  }
  return picks;
}

function decodeAudio(input) {
  const result = spawnSync('ffmpeg', ['-v', 'error', '-i', hostPath(input), '-vn', '-ac', '1', '-ar', String(RATE), '-f', 's16le', '-'],
    { maxBuffer: 1024 * 1024 * 1024 });
  if (result.error) throw result.error;
  if (result.status !== 0 || !result.stdout.length) {
    throw new Error(`звук не прочитан: ${String(result.stderr).trim() || 'в файле нет аудиодорожки'}`);
  }
  return result.stdout;
}

const clock = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

function main(args = process.argv.slice(2), { write = (line) => console.log(line) } = {}) {
  try {
    const [input] = args;
    if (!input || input.startsWith('--')) throw new Error('укажи видео или аудио: automontage highlights <файл>');
    const count = finiteNumber(optionValue(args, 'count', '4'), '--count', { min: 1, max: 30, integer: true });
    const windowSec = finiteNumber(optionValue(args, 'window', '45'), '--window', { min: 5, max: 600, integer: true });
    const wordsPath = optionValue(args, 'words', null);
    const words = wordsPath ? collectWords(normalizeWordTimings(JSON.parse(fs.readFileSync(wordsPath, 'utf8')))) : [];
    configureMediaToolPath();
    const picks = pickHighlights(energyPerSecond(decodeAudio(input)), { count, windowSec });
    write(`Кандидаты по энергии звука (${picks.length}). Это предфильтр, а не оценка смысла.`);
    for (const [index, pick] of picks.entries()) {
      write(`${index + 1}. ${clock(pick.start)}–${clock(pick.end)} (${pick.start}–${pick.end} с), речь ${Math.round(pick.speechShare * 100)}%`);
      const text = words.filter((word) => word.s >= pick.start && word.s < pick.end).map((word) => String(word.w ?? word.t).trim()).join(' ');
      if (text) write(`   ${text}`);
    }
    return 0;
  } catch (error) {
    write(`❌ highlights: ${error.message}`);
    return 1;
  }
}

if (require.main === module) process.exitCode = main();

module.exports = { energyPerSecond, main, pickHighlights, usableRange };
