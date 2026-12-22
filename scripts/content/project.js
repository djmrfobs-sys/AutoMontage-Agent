'use strict';

const fs = require('node:fs');
const path = require('node:path');
const Ajv = require('ajv');

const schema = require('../../schema/content-project.schema.json');
const ajv = new Ajv({ allErrors: true });
const validate = ajv.compile(schema);

function workspacePath(root, id) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id || '')) throw new Error('Некорректный id проекта');
  const parent = path.join(root, 'content-workspaces');
  const dir = path.join(parent, id);
  for (const candidate of [parent, dir]) {
    try { if (!fs.lstatSync(candidate).isDirectory()) throw new Error('Папка паспорта должна быть обычным каталогом'); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  return path.join(dir, 'passport.json');
}

function create(root, id, name) {
  if (!name || !name.trim()) throw new Error('Укажи название через --name');
  const file = workspacePath(root, id);
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  const passport = { version: 1, id, name: name.trim(), audience: '', offer: '', voice: { rules: [], examples: [] }, channels: [], facts: [] };
  fs.writeFileSync(file, JSON.stringify(passport, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
  return file;
}

function check(root, id) {
  const file = workspacePath(root, id);
  const passport = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!validate(passport)) throw new Error(validate.errors.map(e => `${e.instancePath || '/'} ${e.message}`).join('; '));
  if (passport.id !== id) throw new Error('id паспорта не совпадает с папкой');
  const missing = [];
  if (!passport.audience.trim()) missing.push('audience');
  if (!passport.offer.trim()) missing.push('offer');
  if (!passport.voice.rules.length || !passport.voice.examples.length) missing.push('voice.rules и voice.examples');
  if (!passport.channels.length) missing.push('channels');
  return { file, ready: missing.length === 0, missing };
}

module.exports = { workspacePath, create, check };
