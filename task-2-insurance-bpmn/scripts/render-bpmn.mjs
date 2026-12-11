#!/usr/bin/env node
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');
const viewerBundlePath = resolve(repoRoot, 'node_modules/bpmn-js/dist/bpmn-viewer.production.min.js');

function parseArgs(argv) {
  let fileArg = null;
  let outDir = resolve(repoRoot, 'dist');

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--out' || arg === '-o') {
      outDir = resolve(process.cwd(), argv[++i] ?? 'dist');
    } else if (!fileArg) {
      fileArg = arg;
    } else {
      outDir = resolve(process.cwd(), arg);
    }
  }
  return { fileArg, outDir };
}

const { fileArg, outDir } = parseArgs(process.argv.slice(2));
if (!fileArg) {
  console.error('Usage: npm run render -- <path/to/diagram.bpmn> [--out <dir>]');
  process.exit(1);
}

const targetPath = resolve(process.cwd(), fileArg);
if (!existsSync(targetPath)) {
  console.error(`Error: BPMN file not found: ${targetPath}`);
  process.exit(1);
}

if (!existsSync(viewerBundlePath)) {
  console.error(`Error: bpmn-js viewer bundle not found: ${viewerBundlePath}`);
  process.exit(1);
}

const chromePath = process.env.CHROME_BIN || '/usr/bin/google-chrome';
if (!existsSync(chromePath)) {
  console.error(`Error: Chrome executable not found: ${chromePath}`);
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });
const xml = readFileSync(targetPath, 'utf8');
const baseName = basename(targetPath, extname(targetPath));
const svgOutPath = resolve(outDir, `${baseName}.svg`);
const pngOutPath = resolve(outDir, `${baseName}.png`);

const browser = await chromium.launch({
  executablePath: chromePath,
  headless: true,
  args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage']
});

try {
  const page = await browser.newPage({
    viewport: { width: 1920, height: 1080 },
    deviceScaleFactor: 2
  });

  await page.setContent(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    html, body { margin: 0; padding: 0; background: #ffffff; font-family: Arial, Helvetica, sans-serif; }
    #canvas { width: 100vw; height: 100vh; background: #ffffff; }
  </style>
</head>
<body>
  <div id="canvas"></div>
</body>
</html>`);

  await page.addScriptTag({ path: viewerBundlePath });

  const importResult = await page.evaluate(async (diagramXml) => {
    const BpmnViewer = window.BpmnJS;
    const viewer = new BpmnViewer({ container: '#canvas' });
    try {
      const { warnings } = await viewer.importXML(diagramXml);
      if (warnings && warnings.length > 0) {
        return {
          ok: false,
          warnings: warnings.map((w) => w.message || String(w))
        };
      }

      const canvas = viewer.get('canvas');
      canvas.zoom('fit-viewport', 'auto');
      const { svg } = await viewer.saveSVG();

      const svgEl = document.querySelector('#canvas svg');
      const viewportGroup = svgEl.querySelector('g.viewport');
      const bbox = viewportGroup.getBBox();
      const ctm = viewportGroup.getScreenCTM();
      const padding = 24;
      const paddingBottom = 48;

      const x = Math.max(0, Math.floor(bbox.x * ctm.a + ctm.e - padding));
      const y = Math.max(0, Math.floor(bbox.y * ctm.d + ctm.f - padding));
      const width = Math.ceil(bbox.width * ctm.a + padding * 2);
      const height = Math.ceil(bbox.height * ctm.d + padding + paddingBottom);

      return {
        ok: true,
        svg,
        clip: { x, y, width, height },
        bbox: { x: bbox.x, y: bbox.y, width: bbox.width, height: bbox.height }
      };
    } catch (err) {
      return {
        ok: false,
        error: err?.message || String(err),
        warnings: (err?.warnings || []).map((w) => w.message || String(w))
      };
    }
  }, xml);

  if (!importResult.ok) {
    if (importResult.error) {
      console.error(`bpmn-js import error: ${importResult.error}`);
    }
    if (importResult.warnings?.length) {
      for (const w of importResult.warnings) {
        console.error(`bpmn-js import warning: ${w}`);
      }
    }
    process.exitCode = 1;
  } else {
    const pad = 24;
    const padBottom = 48;
    const { bbox } = importResult;
    const minW = Math.max(400, Math.ceil(bbox.width + pad * 2));
    const minH = Math.max(300, Math.ceil(bbox.height + pad + padBottom));

    await page.setViewportSize({ width: minW, height: minH });
    const finalClip = await page.evaluate((diagramXml) => {
      const container = document.querySelector('#canvas');
      container.innerHTML = '';
      container.style.width = `${window.innerWidth}px`;
      container.style.height = `${window.innerHeight}px`;
      const viewer = new window.BpmnJS({ container: '#canvas' });
      return viewer.importXML(diagramXml).then(() => {
        const canvas = viewer.get('canvas');
        const vb = canvas.viewbox();
        const inner = vb.inner;
        const p = 24;
        const pBottom = 48;
        canvas.viewbox({
          x: inner.x - p,
          y: inner.y - p,
          width: inner.width + p * 2,
          height: inner.height + p + pBottom
        });
        return {
          width: Math.ceil(inner.width + p * 2),
          height: Math.ceil(inner.height + p + pBottom)
        };
      });
    }, xml);

    await page.setViewportSize(finalClip);
    await page.screenshot({
      path: pngOutPath,
      clip: { x: 0, y: 0, width: finalClip.width, height: finalClip.height },
      omitBackground: false
    });

    writeFileSync(svgOutPath, importResult.svg, 'utf8');
    console.log(`Render OK:\n  SVG: ${svgOutPath}\n  PNG: ${pngOutPath} (${finalClip.width}x${finalClip.height} @2x)`);
  }
} finally {
  await browser.close();
}
