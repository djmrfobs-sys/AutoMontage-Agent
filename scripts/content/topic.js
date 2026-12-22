'use strict';

const fs = require('node:fs');
const path = require('node:path');
const Ajv = require('ajv');
const { workspacePath, check: checkPassport } = require('./project');

const ajv = new Ajv({ allErrors: true });
const validate = ajv.compile(require('../../schema/content-topic.schema.json'));

function topicPath(root, projectId, topicId) {
  const passport = workspacePath(root, projectId);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(topicId || '')) throw new Error('Некорректный id темы');
  const topicsDir = path.join(path.dirname(passport), 'topics');
  try { if (!fs.lstatSync(topicsDir).isDirectory()) throw new Error('Папка тем должна быть обычным каталогом'); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  const file = path.join(topicsDir, `${topicId}.json`);
  try { if (!fs.lstatSync(file).isFile()) throw new Error('Карточка темы должна быть обычным файлом'); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  return file;
}

function create(root, projectId, topicId, title) {
  if (!title || !title.trim()) throw new Error('Укажи название темы через --title');
  const passport = checkPassport(root, projectId);
  if (!passport.ready) throw new Error(`Сначала заполни паспорт: ${passport.missing.join(', ')}`);
  const file = topicPath(root, projectId, topicId);
  fs.mkdirSync(path.dirname(file), { mode: 0o700 });
  const topic = { version: 1, projectId, id: topicId, title: title.trim(), audienceNeed: '', offerConnection: '', evidence: [], hooks: [], status: 'draft' };
  fs.writeFileSync(file, JSON.stringify(topic, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
  return file;
}

function check(root, projectId, topicId) {
  const passport = checkPassport(root, projectId);
  const file = topicPath(root, projectId, topicId);
  const topic = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!validate(topic)) throw new Error(validate.errors.map(e => `${e.instancePath || '/'} ${e.message}`).join('; '));
  if (topic.projectId !== projectId || topic.id !== topicId) throw new Error('ID карточки не совпадают с папкой и именем файла');
  const missing = [...passport.missing];
  if (!topic.audienceNeed.trim()) missing.push('audienceNeed');
  if (!topic.offerConnection.trim()) missing.push('offerConnection');
  if (!topic.evidence.length) missing.push('evidence');
  if (topic.hooks.length < 2) missing.push('hooks (минимум 2)');
  return { file, ready: missing.length === 0, missing };
}

module.exports = { topicPath, create, check };
