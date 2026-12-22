'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const project = require('../scripts/content/project');
const topic = require('../scripts/content/topic');

test('topic requires a ready passport and meaningful research', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'content-topic-'));
  try {
    const passportFile = project.create(root, 'demo', 'Demo');
    assert.throws(() => topic.create(root, 'demo', 'first', 'First'), /Сначала заполни паспорт/);
    const passport = JSON.parse(fs.readFileSync(passportFile, 'utf8'));
    Object.assign(passport, { audience: 'Authors', offer: 'Course', channels: ['YouTube'], voice: { rules: ['Short'], examples: ['Example'] } });
    fs.writeFileSync(passportFile, JSON.stringify(passport));
    const file = topic.create(root, 'demo', 'first', 'First');
    assert.equal(fs.statSync(file).mode & 0o777, 0o600);
    assert.equal(topic.check(root, 'demo', 'first').ready, false);
    const card = JSON.parse(fs.readFileSync(file, 'utf8'));
    Object.assign(card, { audienceNeed: 'Learn editing', offerConnection: 'Course teaches editing', evidence: [{ claim: '  ', source: '  ', checkedAt: '2026-99-99' }], hooks: ['Same', 'Same'] });
    fs.writeFileSync(file, JSON.stringify(card));
    assert.equal(topic.check(root, 'demo', 'first').ready, false);
    card.evidence = [{ claim: 'A sourced claim', source: 'https://example.org', checkedAt: '2026-12-22' }];
    card.hooks = ['First hook', 'Second hook'];
    fs.writeFileSync(file, JSON.stringify(card));
    assert.equal(topic.check(root, 'demo', 'first').ready, true);
    assert.throws(() => topic.create(root, 'demo', 'first', 'Again'), /EEXIST/);
    assert.throws(() => topic.topicPath(root, 'demo', '../escape'), /Некорректный id/);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
