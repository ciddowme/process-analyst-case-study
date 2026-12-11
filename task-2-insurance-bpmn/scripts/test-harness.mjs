#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');

const results = [];

function record(name, passed, details) {
  results.push({ name, passed, details });
  const tag = passed ? 'PASS' : 'FAIL';
  console.log(`[${tag}] ${name}${details ? `: ${details}` : ''}`);
}

function runCommand(cmd, args) {
  return spawnSync(cmd, args, {
    cwd: repoRoot,
    encoding: 'utf8'
  });
}

// 1. Positive test: check-bpmn on valid-smoke.bpmn
const validFixture = 'tests/fixtures/valid-smoke.bpmn';
const outDir = 'tmp/harness-test';
const posRes = runCommand(process.execPath, [
  resolve(repoRoot, 'scripts/check-bpmn.mjs'),
  validFixture,
  '--out',
  outDir
]);

const posCombined = `${posRes.stdout}\n${posRes.stderr}`;
const hasLayoutStep = posCombined.includes('4/4 Layout Geometry Check') && posCombined.includes('Layout OK:');

if (posRes.status === 0 && hasLayoutStep) {
  record('Positive check-bpmn exit code (all 4 steps)', true, 'exitCode=0, 4/4 Layout OK');
} else {
  record(
    'Positive check-bpmn exit code (all 4 steps)',
    false,
    `expected 0 with 4/4 layout step, got ${posRes.status}, hasLayoutStep=${hasLayoutStep}\n${posRes.stdout}\n${posRes.stderr}`
  );
}

const svgPath = resolve(repoRoot, outDir, 'valid-smoke.svg');
const pngPath = resolve(repoRoot, outDir, 'valid-smoke.png');

if (existsSync(svgPath) && statSync(svgPath).size > 0) {
  const svgContent = readFileSync(svgPath, 'utf8').trimStart();
  const validStart = svgContent.startsWith('<svg') || svgContent.startsWith('<?xml');
  const hasClosing = svgContent.includes('</svg>');
  const hasDataElementId = svgContent.includes('data-element-id');
  const svgOk = validStart && hasClosing && hasDataElementId;
  record(
    'SVG artifact validation',
    svgOk,
    `bytes=${statSync(svgPath).size}, start=${validStart}, close=${hasClosing}, data-element-id=${hasDataElementId}`
  );
} else {
  record('SVG artifact validation', false, `missing or empty: ${svgPath}`);
}

if (existsSync(pngPath) && statSync(pngPath).size > 24) {
  const buf = readFileSync(pngPath);
  const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const sigOk = buf.subarray(0, 8).equals(pngSignature);
  const ihdrType = buf.subarray(12, 16).toString('ascii');
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  const dimsOk = ihdrType === 'IHDR' && width > 200 && height > 200;
  record(
    'PNG artifact validation',
    sigOk && dimsOk,
    `bytes=${buf.length}, signature=${sigOk}, ${ihdrType}=${width}x${height}`
  );
} else {
  record('PNG artifact validation', false, `missing or invalid: ${pngPath}`);
}

// 2. Negative XSD test: invalid-xsd.bpmn must fail
const invalidXsdFixture = 'tests/fixtures/invalid-xsd.bpmn';
const negXsdRes = runCommand(process.execPath, [
  resolve(repoRoot, 'scripts/validate-xsd.mjs'),
  invalidXsdFixture
]);
const negXsdCombined = `${negXsdRes.stdout}\n${negXsdRes.stderr}`;
const negXsdOk = negXsdRes.status !== 0 && /Schemas validity error|fails to validate/i.test(negXsdCombined);
record(
  'Negative XSD validation (invalid-xsd.bpmn)',
  negXsdOk,
  `exitCode=${negXsdRes.status}`
);

// 3. Negative bpmnlint test: invalid-lint.bpmn must fail with expected rules
const invalidLintFixture = 'tests/fixtures/invalid-lint.bpmn';
const negLintRes = runCommand(resolve(repoRoot, 'node_modules/.bin/bpmnlint'), [
  '--max-warnings=0',
  invalidLintFixture
]);
const negLintCombined = `${negLintRes.stdout}\n${negLintRes.stderr}`;
const hasFakeJoin = negLintCombined.includes('fake-join');
const hasOtherExpected =
  negLintCombined.includes('end-event-required') ||
  negLintCombined.includes('label-required');
const negLintOk = negLintRes.status !== 0 && hasFakeJoin && hasOtherExpected;
record(
  'Negative bpmnlint validation (invalid-lint.bpmn)',
  negLintOk,
  `exitCode=${negLintRes.status}, fake-join=${hasFakeJoin}, end-event/label=${hasOtherExpected}`
);

// 4. Negative layout test: invalid-layout.bpmn must be XSD-valid and fail check-layout.mjs
const invalidLayoutFixture = 'tests/fixtures/invalid-layout.bpmn';
const negLayoutXsdRes = runCommand(process.execPath, [
  resolve(repoRoot, 'scripts/validate-xsd.mjs'),
  invalidLayoutFixture
]);
const negLayoutRes = runCommand(process.execPath, [
  resolve(repoRoot, 'scripts/check-layout.mjs'),
  invalidLayoutFixture
]);
const negLayoutCombined = `${negLayoutRes.stdout}\n${negLayoutRes.stderr}`;
const hasPoolCrossingDiag =
  negLayoutCombined.includes('crosses white pool') &&
  negLayoutCombined.includes('Participant_App');
const negLayoutOk = negLayoutXsdRes.status === 0 && negLayoutRes.status !== 0 && hasPoolCrossingDiag;
record(
  'Negative layout validation (invalid-layout.bpmn)',
  negLayoutOk,
  `xsdExit=${negLayoutXsdRes.status}, layoutExit=${negLayoutRes.status}, crossesWhitePool=${hasPoolCrossingDiag}`
);

console.log('\n=== Harness Self-Test Summary ===');
const passedCount = results.filter((r) => r.passed).length;
const totalCount = results.length;
for (const r of results) {
  console.log(`  ${r.passed ? 'PASS' : 'FAIL'} - ${r.name}`);
}
console.log(`Result: ${passedCount}/${totalCount} checks passed`);

if (passedCount !== totalCount) {
  process.exit(1);
}
