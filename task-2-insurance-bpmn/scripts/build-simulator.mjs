#!/usr/bin/env node
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');

const simSrcDir = resolve(repoRoot, 'simulator');
const distSimDir = resolve(repoRoot, 'dist/simulator');
const assetsDir = resolve(distSimDir, 'assets');

const bpmnSrc = resolve(repoRoot, 'diagrams/insurance-policy-purchase.bpmn');
const svgSrc = resolve(repoRoot, 'dist/insurance-policy-purchase.svg');
const pngSrc = resolve(repoRoot, 'dist/insurance-policy-purchase.png');
const viewerSrc = resolve(repoRoot, 'node_modules/bpmn-js/dist/bpmn-navigated-viewer.production.min.js');

const interFontsDir = resolve(repoRoot, 'node_modules/@fontsource-variable/inter/files');
const fontFiles = [
  'inter-cyrillic-wght-normal.woff2',
  'inter-cyrillic-ext-wght-normal.woff2',
  'inter-latin-wght-normal.woff2',
  'inter-latin-ext-wght-normal.woff2'
];

for (const file of [
  resolve(simSrcDir, 'index.html'),
  resolve(simSrcDir, 'styles.css'),
  resolve(simSrcDir, 'app.js'),
  bpmnSrc,
  svgSrc,
  pngSrc,
  viewerSrc,
  ...fontFiles.map((f) => resolve(interFontsDir, f))
]) {
  if (!existsSync(file)) {
    console.error(`Error: required asset not found: ${file}`);
    process.exit(1);
  }
}

const fontsDestDir = resolve(assetsDir, 'fonts');
mkdirSync(fontsDestDir, { recursive: true });

copyFileSync(resolve(simSrcDir, 'index.html'), resolve(distSimDir, 'index.html'));
copyFileSync(resolve(simSrcDir, 'styles.css'), resolve(distSimDir, 'styles.css'));
copyFileSync(resolve(simSrcDir, 'app.js'), resolve(distSimDir, 'app.js'));

copyFileSync(bpmnSrc, resolve(assetsDir, 'insurance-policy-purchase.bpmn'));
copyFileSync(svgSrc, resolve(assetsDir, 'insurance-policy-purchase.svg'));
copyFileSync(pngSrc, resolve(assetsDir, 'insurance-policy-purchase.png'));
copyFileSync(viewerSrc, resolve(assetsDir, 'bpmn-navigated-viewer.production.min.js'));
for (const fontFile of fontFiles) {
  copyFileSync(resolve(interFontsDir, fontFile), resolve(fontsDestDir, fontFile));
}

const bundleData = {
  bpmnBase64: readFileSync(bpmnSrc).toString('base64'),
  svgBase64: readFileSync(svgSrc).toString('base64'),
  pngBase64: readFileSync(pngSrc).toString('base64')
};

writeFileSync(
  resolve(assetsDir, 'bundle-data.js'),
  `window.BPMN_BUNDLE_DATA = ${JSON.stringify(bundleData)};\n`,
  'utf8'
);

console.log(`Simulator build OK -> ${distSimDir}`);
