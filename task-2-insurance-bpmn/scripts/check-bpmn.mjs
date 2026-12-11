#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');

function parseArgs(argv) {
  let fileArg = null;
  let outDir = null;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--out' || arg === '-o') {
      outDir = argv[++i];
    } else if (!fileArg) {
      fileArg = arg;
    } else if (!outDir) {
      outDir = arg;
    }
  }
  return { fileArg, outDir };
}

const { fileArg, outDir } = parseArgs(process.argv.slice(2));
if (!fileArg) {
  console.error('Usage: npm run check -- <path/to/diagram.bpmn> [--out <dir>]');
  process.exit(1);
}

const targetPath = resolve(process.cwd(), fileArg);

function runStep(label, cmd, args) {
  console.log(`\n==> [${label}]`);
  const res = spawnSync(cmd, args, { cwd: repoRoot, stdio: 'inherit' });
  if (res.status !== 0) {
    console.error(`\n[${label}] FAILED with exit code ${res.status ?? 1}`);
    process.exit(res.status ?? 1);
  }
}

runStep('1/4 XSD Validation', process.execPath, [
  resolve(__dirname, 'validate-xsd.mjs'),
  targetPath
]);

runStep('2/4 bpmnlint', resolve(repoRoot, 'node_modules/.bin/bpmnlint'), [
  '--max-warnings=0',
  targetPath
]);

const renderArgs = [resolve(__dirname, 'render-bpmn.mjs'), targetPath];
if (outDir) {
  renderArgs.push('--out', resolve(process.cwd(), outDir));
}
runStep('3/4 Render SVG/PNG', process.execPath, renderArgs);

runStep('4/4 Layout Geometry Check', process.execPath, [
  resolve(__dirname, 'check-layout.mjs'),
  targetPath
]);

console.log('\nALL CHECKS PASSED (XSD + bpmnlint + Render + Layout)');
