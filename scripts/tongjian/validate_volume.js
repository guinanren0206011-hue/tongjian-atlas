#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const {
  validateVolume,
  validateFactionWikiCollection,
  validatePersonWikiCollection,
} = require('../../js/tongjian/schema.js');

function printUsage() {
  console.error('Usage: node scripts/tongjian/validate_volume.js <file.json> [--factions | --persons]');
}

function main(argv) {
  const args = argv.slice(2);
  let factionMode = false;
  let personMode = false;
  let targetFile = null;

  for (const arg of args) {
    if (arg === '--factions' || arg === '--faction') {
      factionMode = true;
    } else if (arg === '--persons' || arg === '--person') {
      personMode = true;
    } else if (arg === '-h' || arg === '--help') {
      printUsage();
      process.exit(0);
    } else if (!targetFile) {
      targetFile = arg;
    } else {
      console.error(`FAIL: Unexpected argument "${arg}"`);
      printUsage();
      process.exit(1);
    }
  }

  if (!targetFile) {
    console.error('FAIL: Missing input JSON file path');
    printUsage();
    process.exit(1);
  }

  const resolvedPath = path.resolve(process.cwd(), targetFile);
  if (!fs.existsSync(resolvedPath)) {
    console.error(`FAIL: File not found: ${resolvedPath}`);
    process.exit(1);
  }

  let parsed;
  try {
    const raw = fs.readFileSync(resolvedPath, 'utf8');
    parsed = JSON.parse(raw);
  } catch (err) {
    console.error(`FAIL: Invalid JSON in ${targetFile}: ${err.message}`);
    process.exit(1);
  }

  if (factionMode) {
    const result = validateFactionWikiCollection(parsed);
    if (!result.valid) {
      console.error(`FAIL (${result.errors.length} errors):`);
      for (const e of result.errors) {
        console.error(`  - ${e}`);
      }
      process.exit(1);
    }
    console.log(`PASS (${result.factionCount} factions)`);
    process.exit(0);
  }

  if (personMode) {
    const result = validatePersonWikiCollection(parsed);
    if (!result.valid) {
      console.error(`FAIL (${result.errors.length} errors):`);
      for (const e of result.errors) {
        console.error(`  - ${e}`);
      }
      process.exit(1);
    }
    console.log(`PASS (${result.personCount} persons)`);
    process.exit(0);
  }

  const result = validateVolume(parsed);
  if (!result.valid) {
    console.error(`FAIL (${result.errors.length} errors):`);
    for (const e of result.errors) {
      console.error(`  - ${e}`);
    }
    process.exit(1);
  }

  console.log(`PASS (${result.beatCount} beats)`);
  process.exit(0);
}

main(process.argv);
