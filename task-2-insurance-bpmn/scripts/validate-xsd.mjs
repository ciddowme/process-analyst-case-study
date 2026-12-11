#!/usr/bin/env node
import { existsSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');
const schemaPath = resolve(repoRoot, 'schemas/omg-bpmn-2.0/BPMN20.xsd');

function whichXmllint() {
  try {
    return execFileSync('which', ['xmllint'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    // Not in PATH; fall back to known locations
    return '';
  }
}

function findXmllint() {
  // Order: explicit override -> PATH -> active conda/micromamba env -> user-local env -> system paths.
  const candidates = [
    process.env.XMLLINT_BIN,
    whichXmllint(),
    process.env.CONDA_PREFIX ? join(process.env.CONDA_PREFIX, 'bin', 'xmllint') : '',
    join(homedir(), '.local/micromamba/envs/tauri/bin/xmllint'),
    '/usr/bin/xmllint',
    '/usr/local/bin/xmllint'
  ].filter(Boolean);

  return candidates.find((p) => existsSync(p));
}

const fileArg = process.argv[2];
if (!fileArg) {
  console.error('Usage: npm run xsd -- <path/to/diagram.bpmn>');
  process.exit(1);
}

const targetPath = resolve(process.cwd(), fileArg);
if (!existsSync(targetPath)) {
  console.error(`Error: BPMN file not found: ${targetPath}`);
  process.exit(1);
}

if (!existsSync(schemaPath)) {
  console.error(`Error: OMG BPMN 2.0 XSD schema not found: ${schemaPath}`);
  process.exit(1);
}

const xmllintBin = findXmllint();
if (!xmllintBin) {
  console.error('Error: xmllint binary not found in PATH or standard locations.');
  process.exit(1);
}

const result = spawnSync(
  xmllintBin,
  ['--nonet', '--noout', '--schema', schemaPath, targetPath],
  { encoding: 'utf8' }
);

if (result.stdout) process.stdout.write(result.stdout);
if (result.stderr) process.stderr.write(result.stderr);

if (result.error) {
  console.error(`Failed to execute xmllint: ${result.error.message}`);
  process.exit(1);
}

if (result.status !== 0) {
  console.error(`XSD validation FAILED (${result.status}): ${targetPath}`);
  process.exit(result.status ?? 1);
}

console.log(`XSD OK: ${targetPath}`);
