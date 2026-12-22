'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { create, check, workspacePath } = require('../scripts/content/project');

test('passport starts private and becomes ready only with project context', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'content-passport-'));
  try {
    const file = create(root, 'test-project', 'Тестовый проект');
    assert.equal(fs.statSync(file).mode & 0o777, 0o600);
    assert.equal(check(root, 'test-project').ready, false);
    const passport = JSON.parse(fs.readFileSync(file, 'utf8'));
    passport.audience = 'Начинающие авторы';
    passport.offer = 'Курс монтажа';
    passport.voice = { rules: ['Писать коротко'], examples: ['Пример авторского текста'] };
    passport.channels = ['YouTube'];
    fs.writeFileSync(file, JSON.stringify(passport));
    assert.equal(check(root, 'test-project').ready, true);
    assert.throws(() => create(root, 'test-project', 'Другое имя'), /EEXIST/);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('passport path cannot escape private content root', () => {
  assert.throws(() => workspacePath('/tmp/example', '../outside'), /Некорректный id/);
  assert.throws(() => workspacePath('/tmp/example', 'bad/name'), /Некорректный id/);
});

test('passport refuses a symlinked content directory', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'content-link-'));
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'content-outside-'));
  try {
    fs.symlinkSync(outside, path.join(root, 'content-workspaces'));
    assert.throws(() => create(root, 'test-project', 'Test'), /обычным каталогом/);
    assert.equal(fs.readdirSync(outside).length, 0);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(outside, { recursive: true, force: true });
  }
});
