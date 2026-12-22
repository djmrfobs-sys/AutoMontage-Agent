#!/usr/bin/env node
'use strict';

const path = require('node:path');
const { create, check } = require('./project');

function main(argv = process.argv.slice(2), root = process.cwd()) {
  if (argv[0] === 'init' && argv[1] && argv[2] === '--name' && argv[3] && argv.length === 4) {
    console.log(`Создан черновик: ${path.relative(root, create(root, argv[1], argv[3]))}`);
    return 0;
  }
  if (argv[0] === 'check' && argv[1] && argv.length === 2) {
    const result = check(root, argv[1]);
    console.log(result.ready ? 'Паспорт готов к работе.' : `Паспорт требует заполнения: ${result.missing.join(', ')}`);
    return result.ready ? 0 : 2;
  }
  console.log('Использование: automontage content init <id> --name <название> | content check <id>');
  return argv[0] === '--help' ? 0 : 1;
}

if (require.main === module) {
  try { process.exitCode = main(); }
  catch (error) { console.error(`❌ ${error.message}`); process.exitCode = 1; }
}

module.exports = { main };
