#!/usr/bin/env node
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { startSimulatorServer } from './serve-simulator.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');
const distSimDir = resolve(repoRoot, 'dist/simulator');
const screenshotsDir = resolve(repoRoot, 'tmp/screenshots');

const chromePath = process.env.CHROME_BIN || '/usr/bin/google-chrome';
if (!existsSync(chromePath)) {
  console.error(`Error: Chrome executable not found: ${chromePath}`);
  process.exit(1);
}

const RAW_XML_CODE_RE = /(StartEvent|EndEvent|BoundaryEvent|Event|Activity|Flow|Gateway|DataAssoc|DataStoreRef|MessageFlow|Participant)_/;
const STAGE_KEY_RE = /stage_\d/;
const PRESET_KEY_RE = /\b(retry_then_buy|empty_timeout|selection_timeout|payment_timeout)\b/;

// 0.1 No Unicode en/em dashes in docs and simulator source
for (const relPath of ['ONE_PAGER.md', 'SPEC.md', 'EXECUTIVE_AI_LOG.md', 'simulator/index.html', 'simulator/app.js']) {
  const txt = readFileSync(resolve(repoRoot, relPath), 'utf8');
  assert.equal(/[\u2013\u2014]/.test(txt), false, `${relPath} must not contain Unicode en/em dashes (use "-")`);
}

// 0.2 Executive AI Log is written in plain language: no raw XML ids, stage keys or preset codes
{
  const logText = readFileSync(resolve(repoRoot, 'EXECUTIVE_AI_LOG.md'), 'utf8');
  assert.equal(RAW_XML_CODE_RE.test(logText), false, 'EXECUTIVE_AI_LOG.md must not contain raw XML ids');
  assert.equal(STAGE_KEY_RE.test(logText), false, 'EXECUTIVE_AI_LOG.md must not contain internal stage keys');
  assert.equal(PRESET_KEY_RE.test(logText), false, 'EXECUTIVE_AI_LOG.md must not contain internal preset codes');
  assert.equal(/Two-Strike/i.test(logText), false, 'EXECUTIVE_AI_LOG.md must describe the regression rule in plain words');
  assert.equal(/Этап 3\.1, коммит `c063fbc`/.test(logText), true, 'Label-gap fix must be attributed to Stage 3.1 (c063fbc)');
}

// 0.3 No customer brand or absolute home paths in tracked project sources
{
  const leakRe = new RegExp(['m', 'o', 'e', 'x'].join('') + '|' + ['', 'home', 'claude'].join('/'), 'i');
  const skipDirs = new Set(['node_modules', '.git', 'dist', 'tmp', 'schemas']);
  const selfPath = fileURLToPath(import.meta.url);
  const textExt = /\.(md|mjs|js|json|html|css|bpmn|bpmnlintrc|gitignore)$|^\.bpmnlintrc$/;
  const leaks = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      if (skipDirs.has(name)) continue;
      const abs = join(dir, name);
      const st = statSync(abs);
      if (st.isDirectory()) {
        walk(abs);
      } else if (textExt.test(name) && abs !== selfPath) {
        const txt = readFileSync(abs, 'utf8');
        if (leakRe.test(txt)) leaks.push(relative(repoRoot, abs));
      }
    }
  };
  walk(repoRoot);
  assert.deepEqual(leaks, [], `Brand name or absolute home path leaked into: ${leaks.join(', ')}`);
}

// 0.4 Byte-for-byte .bpmn fidelity (dist copy + embedded bundle)
const srcBpmnBytes = readFileSync(resolve(repoRoot, 'diagrams/insurance-policy-purchase.bpmn'));
const distBpmnBytes = readFileSync(resolve(distSimDir, 'assets/insurance-policy-purchase.bpmn'));
assert.equal(Buffer.compare(srcBpmnBytes, distBpmnBytes), 0, 'dist/simulator/assets/insurance-policy-purchase.bpmn must match source byte-for-byte');

const bundleJsRaw = readFileSync(resolve(distSimDir, 'assets/bundle-data.js'), 'utf8').trim();
const bundlePrefix = 'window.BPMN_BUNDLE_DATA = ';
assert.equal(bundleJsRaw.startsWith(bundlePrefix), true, 'bundle-data.js must start with window.BPMN_BUNDLE_DATA = ');
const bundleData = JSON.parse(bundleJsRaw.slice(bundlePrefix.length).replace(/;\s*$/, ''));
assert.equal(
  Buffer.compare(srcBpmnBytes, Buffer.from(bundleData.bpmnBase64 || '', 'base64')),
  0,
  'dist/simulator/assets/bundle-data.js bpmnBase64 must match source .bpmn byte-for-byte'
);

// 0.5 Parse ONE_PAGER.md risk matrix for word-for-word sync with the web tab
function stripMd(text) {
  return String(text).replace(/\*\*/g, '').replace(/`/g, '').replace(/\s+/g, ' ').trim();
}
const mdRisks = readFileSync(resolve(repoRoot, 'ONE_PAGER.md'), 'utf8')
  .split('\n')
  .filter((line) => /^\|\s*\*\*R\d\.\*\*/.test(line))
  .map((line) => {
    const cells = line.split('|').slice(1, -1).map((c) => stripMd(c));
    const head = cells[0].match(/^(R\d)\.\s*\[([^\]]+)\]\s*(.+)$/);
    assert.ok(head, `Cannot parse ONE_PAGER.md risk head: ${cells[0]}`);
    return { code: head[1], priority: head[2], title: head[3], nodes: cells[1], breaks: cells[2], mitigation: cells[3] };
  });
assert.equal(mdRisks.length, 6, 'ONE_PAGER.md must contain exactly 6 risks R1-R6');

mkdirSync(screenshotsDir, { recursive: true });

let server = null;
let browser = null;
const consoleErrors = [];
const pageErrors = [];

try {
  const started = await startSimulatorServer({ rootDir: distSimDir, port: 0 });
  server = started.server;
  const url = started.url;

  // 0.6 Static server hygiene: nosniff + no path traversal
  {
    const res = await fetch(`${url}/index.html`);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff', 'Server must send X-Content-Type-Options: nosniff');
    const trav = await fetch(`${url}/..%2f..%2fpackage.json`);
    assert.equal(trav.status, 404, 'Server must reject path traversal');
    assert.equal(trav.headers.get('x-content-type-options'), 'nosniff', '404 responses must also send nosniff');
  }

  browser = await chromium.launch({
    executablePath: chromePath,
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage']
  });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const page = await context.newPage();

  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(err.message || String(err)));

  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForSelector('#bpmn-canvas svg g.djs-element[data-element-id="StartEvent_SearchRequested"]');

  // Helpers
  async function hasClass(elementId, cls) {
    return page.evaluate(
      ({ id, c }) => {
        const el = document.querySelector(`#bpmn-canvas g.djs-element[data-element-id="${id}"]`);
        return Boolean(el && el.classList.contains(c));
      },
      { id: elementId, c: cls }
    );
  }
  async function assertNoOverflow(label) {
    const ok = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    assert.equal(ok, true, `Horizontal overflow detected (${label})`);
  }
  async function assertCleanUiText(contextLabel) {
    const { protoText, liveText } = await page.evaluate(() => ({
      protoText: document.getElementById('proto-body')?.innerText || '',
      liveText: document.getElementById('live-text')?.innerText || ''
    }));
    assert.equal(RAW_XML_CODE_RE.test(protoText), false, `Raw XML code found in #proto-body (${contextLabel}): ${protoText}`);
    assert.equal(RAW_XML_CODE_RE.test(liveText), false, `Raw XML code found in #live-text (${contextLabel}): ${liveText}`);
  }
  const protoText = () => page.locator('#proto-body').innerText();
  const stepCounter = () => page.locator('#step-counter').innerText();
  const statePill = async () => (await page.locator('#proto-state-pill').innerText()).trim();
  async function next(times = 1) {
    for (let i = 0; i < times; i += 1) await page.click('#btn-step-next');
  }
  async function elementInsideCanvas(elementId) {
    return page.evaluate((id) => {
      const canvasRect = document.getElementById('bpmn-canvas').getBoundingClientRect();
      const el = document.querySelector(`#bpmn-canvas g[data-element-id="${id}"] .djs-visual`);
      if (!el) return { ok: false, reason: 'missing' };
      const r = el.getBoundingClientRect();
      const ok =
        r.width + r.height > 0 &&
        r.left >= canvasRect.left - 1 &&
        r.right <= canvasRect.right + 1 &&
        r.top >= canvasRect.top - 1 &&
        r.bottom <= canvasRect.bottom + 1;
      return { ok, rect: [r.left, r.top, r.right, r.bottom].map(Math.round), canvas: [canvasRect.left, canvasRect.top, canvasRect.right, canvasRect.bottom].map(Math.round) };
    }, elementId);
  }

  // 1. Read-only canvas, Russian canvas tools
  assert.equal(await page.locator('.djs-palette').count(), 0, 'NavigatedViewer must not render a modeling palette');
  await assertNoOverflow('initial');
  assert.equal((await page.locator('#btn-canvas-fit').innerText()).trim(), 'Вместить', 'Fit button must be labelled «Вместить»');
  const fitButtons = await page.evaluate(
    () => Array.from(document.querySelectorAll('button')).filter((b) => /^\s*Fit\s*$/i.test(b.textContent || '')).length
  );
  assert.equal(fitButtons, 0, 'There must be no English «Fit» button');

  // 2. Step 1: 152-FZ consent (operator, NSIS, revocation) is unchecked and blocks «Найти»
  assert.equal(await page.locator('#chk-pd-consent').isChecked(), false, '152-FZ consent must be unchecked on initial load');
  assert.equal(await page.locator('#proto-btn-find').isDisabled(), true, 'Find button must be disabled until consent is checked');
  assert.equal(await page.locator('#pd-consent-hint').isVisible(), true, 'Consent hint must be visible initially');
  const step1Text = await protoText();
  for (const needle of ['АО «НСИС»', 'Оператору платформы (демо)', 'отзыв согласия', 'ч. 4 ст. 9 152-ФЗ', 'Перечень 12 подключенных СК']) {
    assert.equal(step1Text.includes(needle), true, `Step 1 consent must mention «${needle}»`);
  }
  await page.click('#proto-link-insurers');
  assert.equal(await page.locator('#insurers-list-memo').isVisible(), true, 'Insurers list link must open an inline memo');
  assert.equal(await page.locator('#chk-pd-consent').isChecked(), false, 'Opening the insurers list must not tick the consent');
  assert.equal((await page.locator('#insurers-list-memo').innerText()).includes('3 примера из 12 СК'), true, 'Insurers memo must explain 3 of 12 insurers');
  await page.waitForTimeout(300);
  await page.screenshot({ path: resolve(screenshotsDir, '00-step1-152fz.png') });

  await page.check('#chk-pd-consent');
  assert.equal(await page.locator('#proto-btn-find').isDisabled(), false, 'Checking 152-FZ consent must enable «Найти»');
  assert.equal(await page.locator('#pd-consent-hint').isVisible(), false, 'Consent hint must hide when checked');
  await page.uncheck('#chk-pd-consent');
  assert.equal(await page.locator('#proto-btn-find').isDisabled(), true, 'Unchecking 152-FZ consent must disable «Найти»');

  // 3. Stepper bypass from step 1 auto-marks consent with a visible note
  await page.click('#preset-happy');
  assert.equal(await page.locator('#chk-pd-consent').isChecked(), false, 'Consent must reset after selecting a preset');
  await next();
  assert.equal((await page.locator('#auto-notes').innerText()).includes('Согласие 152-ФЗ отмечено автоматически для демо-прохода'), true, 'Stepper bypass must show the auto-consent note');
  await page.click('#btn-step-prev');
  assert.equal(await page.locator('#chk-pd-consent').isChecked(), true, 'Consent must be synchronously checked after stepper bypass');
  assert.equal(await page.locator('#proto-btn-find').isDisabled(), false, '«Найти» must be enabled after stepper bypass');
  assert.equal(await page.locator('#pd-consent-auto-note').isVisible(), true, 'Step 1 must explain that consent was auto-marked');

  // 3.1 Trace chip jump also auto-marks consent
  await page.click('#preset-happy');
  await page.click('#trace-items .trace-chip[data-step-index="2"]');
  await page.click('#trace-items .trace-chip[data-step-index="0"]');
  assert.equal(await page.locator('#chk-pd-consent').isChecked(), true, 'Trace chip jump must auto-mark 152-FZ consent');

  // 4. #chk-simulate-empty syncs route immediately
  await page.click('#preset-happy');
  await page.check('#chk-simulate-empty');
  assert.equal(await stepCounter(), 'Шаг 1 / 11', 'Checking #chk-simulate-empty must sync preset steps to 11');
  await next();
  await page.waitForTimeout(150);
  const emptyQueryText = await protoText();
  assert.equal(emptyQueryText.includes('Нет подходящего тарифа по условиям') && emptyQueryText.includes('12 из 12 СК'), true, 'Empty answer must show compact 12-insurer business-refusal status');

  // 5. Happy path
  await page.click('#preset-happy');
  await page.waitForTimeout(150);
  await assertCleanUiText('preset-happy step 0');
  await next(); // query_insurers
  await assertCleanUiText('happy step 1');
  let txt = await protoText();
  assert.equal(txt.includes('₽'), false, 'Query step must not duplicate prices');
  assert.equal(txt.includes('из 12 СК'), true, 'Query step must show progress of 12 insurers');
  await next(); // check_found_yes
  txt = await protoText();
  assert.equal(txt.includes('Ответили 12 из 12 СК') && txt.includes('от 7 450 ₽'), true, 'Found step must show compact summary');
  assert.equal(await page.locator('#proto-body .offer-card').count(), 0, 'Found step must not render offer cards');
  await next(); // rank_and_cache
  await page.waitForTimeout(700);
  await assertCleanUiText('happy step 3 (AND)');
  assert.equal(await hasClass('Activity_RankPolicies', 'bpmn-node-active'), true, 'Activity_RankPolicies must be active in AND');
  assert.equal(await hasClass('Activity_CacheQuotes', 'bpmn-node-active'), true, 'Activity_CacheQuotes must be active simultaneously in AND');
  assert.equal(await hasClass('DataStoreRef_QuoteCache', 'bpmn-node-active'), true, 'DataStoreRef_QuoteCache must be active in AND');
  assert.equal((await protoText()).includes('токен котировки'), true, 'AND step must mention the cache fallback');
  await page.screenshot({ path: resolve(screenshotsDir, '02-and-parallel.png') });

  await next(); // show_policies
  await page.waitForTimeout(700);
  await assertCleanUiText('happy step 4 (show_policies)');
  assert.equal(await page.locator('#proto-body .offer-card').count(), 3, 'Showcase must render 3 offer cards');
  await page.screenshot({ path: resolve(screenshotsDir, '01-simulator-split.png') });

  // 6. Bug 1: selection timeout -> Назад -> «Оформить» goes to payment init, not back to timeout
  await page.click('#proto-btn-selection-timeout');
  await page.waitForTimeout(400);
  await assertCleanUiText('selection_timeout');
  assert.equal(await hasClass('BoundaryEvent_SelectionTimeout', 'bpmn-node-active'), true, 'Selection timeout must highlight the TTL timer');
  assert.equal(await hasClass('EndEvent_SelectionTimeout', 'bpmn-node-active'), true, 'Selection timeout must end at the showcase timeout end event');
  assert.equal(await page.locator('#preset-happy.is-active').count(), 0, 'Happy preset must not stay active in the timeout branch');
  assert.equal((await page.locator('#branch-status-pill').innerText()).includes('Таймаут витрины'), true, 'Branch pill must display Таймаут витрины');
  await page.click('#btn-step-prev');
  assert.equal(await statePill(), 'Выбор полиса', 'Назад from showcase timeout must return to the showcase');
  assert.equal(await stepCounter(), 'Шаг 5 / 9', 'Назад from timeout must restore the full happy route');
  await page.locator('#proto-body .proto-btn-buy').first().click();
  await page.waitForTimeout(300);
  assert.equal(await statePill(), 'Заявка в СК', '«Оформить» after showcase timeout must go to payment init');
  assert.equal(await hasClass('Activity_InitPayment', 'bpmn-node-active'), true, 'Payment init must be active after «Оформить»');
  assert.equal(await page.locator('#preset-happy.is-active').count(), 1, 'Happy preset highlight must be restored');
  assert.equal(await page.locator('#branch-status-pill').isVisible(), false, 'Branch pill must hide after returning to the normal route');

  // 7. KID consent gate on payment init
  assert.equal(await page.locator('#chk-offer-consent').isChecked(), false, 'Offer/KID consent must start unchecked');
  assert.equal(await page.locator('#proto-btn-to-pay').isDisabled(), true, 'Pay button must be disabled until KID consent');
  assert.equal(await page.locator('#offer-consent-hint').isVisible(), true, 'KID hint must be visible');
  const initText = await protoText();
  assert.equal(initText.includes('правилами страхования и КИД выбранной СК'), true, 'Payment init must show the real KID checkbox text');
  assert.equal(initText.includes('Ознакомлен с правилами страхования и КИД СК ·'), false, 'Fake post-factum KID plate must be removed');
  await page.click('#proto-doc-kid');
  assert.equal(await page.locator('#offer-doc-memo').isVisible(), true, 'KID link must open an inline memo');
  assert.equal(await page.locator('#chk-offer-consent').isChecked(), false, 'Opening KID memo must not tick the checkbox');
  await page.waitForTimeout(300);
  await page.screenshot({ path: resolve(screenshotsDir, '05-kid-consent.png') });
  await page.check('#chk-offer-consent');
  assert.equal(await page.locator('#proto-btn-to-pay').isDisabled(), false, 'KID consent must enable the pay button');
  await page.click('#proto-btn-to-pay');
  assert.equal(await statePill(), 'Оплата в СК', 'Pay button must open the insurer payment page');
  await assertCleanUiText('payment_page');

  // 7.1 Payment timeout -> Назад -> «Подтвердить оплату» -> LK
  await page.click('#proto-btn-pay-timeout');
  await page.waitForTimeout(400);
  await assertCleanUiText('payment_timeout');
  assert.equal(await hasClass('EndEvent_PaymentTimeout', 'bpmn-node-active'), true, 'Payment timeout must end at the payment timeout end event');
  assert.equal(await page.locator('#branch-status-pill').isVisible(), true, 'Branch pill must be visible on payment timeout');
  const payTimeoutText = await protoText();
  assert.equal(payTimeoutText.includes('ORD-2026-84192') && payTimeoutText.includes('фоновая сверка'), true, 'Payment timeout must show order id and async reconciliation');
  await page.click('#btn-step-prev');
  assert.equal(await statePill(), 'Оплата в СК', 'Назад from payment timeout must return to the payment page');
  await page.click('#proto-btn-pay-ok');
  assert.equal(await statePill(), 'Оплата подтверждена', '«Подтвердить оплату» after timeout must save the policy');
  await page.click('#proto-btn-advance');
  await page.waitForTimeout(650);
  assert.equal(await hasClass('EndEvent_PolicyPurchased', 'bpmn-node-active'), true, 'Route must end at policy purchased');
  assert.equal(await stepCounter(), 'Шаг 9 / 9', 'Happy route must be fully restored');
  const lkText = await protoText();
  assert.equal(lkText.includes('УКЭП') && lkText.includes('user@example.com'), true, 'LK screen must show UKEP and RFC 2606 mock email');

  // 8. Bug 2: «Сброс» after payment timeout restores preset route and clears consents
  await page.click('#preset-happy');
  await page.click('#trace-items .trace-chip[data-step-index="6"]'); // payment_page (auto consents)
  assert.equal(await statePill(), 'Оплата в СК', 'Trace jump must reach the payment page');
  await page.click('#proto-btn-pay-timeout');
  await page.click('#btn-step-reset');
  assert.equal(await stepCounter(), 'Шаг 1 / 9', '«Сброс» must restore the original happy route');
  assert.equal(await page.locator('#trace-items .trace-chip').count(), 9, '«Сброс» must restore all 9 trace chips');
  assert.equal(await page.locator('#chk-pd-consent').isChecked(), false, '«Сброс» must clear 152-FZ consent');
  assert.equal(await page.locator('#preset-happy.is-active').count(), 1, '«Сброс» must restore the preset highlight');
  assert.equal(await page.locator('#branch-status-pill').isVisible(), false, '«Сброс» must hide the branch pill');
  await page.click('#trace-items .trace-chip[data-step-index="5"]');
  assert.equal(await page.locator('#chk-offer-consent').isChecked(), false, '«Сброс» must clear KID consent');

  // 8.1 Retry preset: showcase timeout -> «Сброс» and -> Назад -> «Оформить»
  await page.click('#preset-retry');
  await page.click('#trace-items .trace-chip[data-step-index="6"]');
  assert.equal(await statePill(), 'Выбор полиса', 'Retry preset must reach the showcase');
  await page.click('#proto-btn-selection-timeout');
  await page.click('#btn-step-reset');
  assert.equal(await stepCounter(), 'Шаг 1 / 11', '«Сброс» must restore the retry route');
  assert.equal(await page.locator('#preset-retry.is-active').count(), 1, '«Сброс» must keep the retry preset active');
  await page.click('#trace-items .trace-chip[data-step-index="6"]');
  await page.click('#proto-btn-selection-timeout');
  await page.click('#btn-step-prev');
  await page.locator('#proto-body .proto-btn-buy').first().click();
  assert.equal(await statePill(), 'Заявка в СК', 'Retry route: «Оформить» after timeout must go to payment init');
  assert.equal(await stepCounter(), 'Шаг 8 / 11', 'Retry route prefix must be preserved');

  // 9. Preset 2 end-to-end: no duplicated price showcase before the showcase
  await page.click('#preset-retry');
  await assertCleanUiText('preset-retry step 0');
  for (let i = 0; i < 10; i += 1) {
    await page.click('#btn-step-next');
    await assertCleanUiText(`preset-retry step ${i + 1}`);
    if (i === 2) {
      const retryBody = await protoText();
      assert.equal(retryBody.includes('Было -> Стало'), true, 'Retry query screen must show parameter diff');
      assert.equal(retryBody.includes('ответили 12 СК, найдено 3 подходящих тарифа (от 7 450 ₽)'), true, 'Retry query must show compact insurer status');
      assert.equal(await page.locator('#proto-body .offer-card').count(), 0, 'Retry query must not render price cards');
    }
    if (i === 3) {
      assert.equal(await page.locator('#proto-body .offer-card').count(), 0, 'Found step after retry must not render price cards');
    }
  }
  await page.waitForTimeout(650);
  assert.equal(await hasClass('EndEvent_PolicyPurchased', 'bpmn-node-active'), true, 'Preset 2 must end at policy purchased');
  assert.equal(await hasClass('Activity_NotifyEmpty', 'bpmn-node-done'), true, 'Cumulative done nodes must keep the empty notice done');
  assert.equal(await hasClass('Event_CatchRevisedParams', 'bpmn-node-done'), true, 'Cumulative done nodes must keep revised params done');

  // 10. Preset 3: Empty -> Session Timeout
  await page.click('#preset-timeout');
  for (let i = 0; i < 3; i += 1) {
    await page.click('#btn-step-next');
    await assertCleanUiText(`preset-timeout step ${i + 1}`);
  }
  await page.waitForTimeout(650);
  assert.equal(await hasClass('EndEvent_SearchTimeout', 'bpmn-node-active'), true, 'Preset 3 must end at session timeout');

  // 11. R2 highlights the policy selection step and the TTL timer
  await page.click('#risk-chip-R2');
  await page.waitForTimeout(550);
  assert.equal(await hasClass('Activity_SelectPolicy', 'bpmn-node-risk'), true, 'R2 must highlight Activity_SelectPolicy');
  assert.equal(await hasClass('BoundaryEvent_SelectionTimeout', 'bpmn-node-risk'), true, 'R2 must highlight the showcase TTL timer');
  assert.equal((await page.locator('#risk-detail').innerText()).includes('Блокер запуска'), true, 'R2 must be a launch blocker');
  await page.click('#btn-clear-risk');

  // 12. R3 live text + clearing
  const stepLiveBeforeRisk = await page.locator('#live-text').innerText();
  await page.click('#risk-chip-R3');
  await page.waitForTimeout(550);
  assert.equal(await hasClass('Activity_RedirectToPayment', 'bpmn-node-risk'), true, 'R3 must highlight the redirect to payment');
  assert.equal(await hasClass('Activity_ReceivePaymentConfirmation', 'bpmn-node-risk'), true, 'R3 must highlight the payment confirmation');
  assert.equal(await page.locator('#live-badge').innerText(), 'РИСК R3', 'Live badge must switch to РИСК R3');
  assert.equal((await page.locator('#live-text').innerText()).includes('return_url'), true, 'Live text must reflect selected risk R3');
  await page.click('#btn-clear-risk');
  assert.equal(await page.locator('#live-badge').innerText(), 'СЕЙЧАС', 'Live badge must restore to Сейчас');
  assert.equal(await page.locator('#live-text').innerText(), stepLiveBeforeRisk, 'Live text must restore to current step');

  // 12.1 Inspector does not overlap the canvas and is localized
  await page.click('#risk-chip-R3');
  await page.waitForTimeout(450);
  await page.locator('#bpmn-canvas g.djs-element[data-element-id="Activity_ReceivePaymentConfirmation"]').click();
  await page.waitForSelector('#inspector-panel:not(.is-hidden)');
  await page.waitForTimeout(500);
  const inspectorMetrics = await page.evaluate(() => {
    const canvasRect = document.getElementById('bpmn-canvas').getBoundingClientRect();
    const inspEl = document.getElementById('inspector-panel');
    const inspTypeEl = document.getElementById('inspector-type');
    return {
      canvasRight: canvasRect.right,
      inspectorLeft: inspEl.getBoundingClientRect().left,
      elementIdAttr: inspEl.getAttribute('data-element-id'),
      typeText: inspTypeEl?.innerText?.trim() || '',
      typeTextTransform: inspTypeEl ? getComputedStyle(inspTypeEl).textTransform : '',
      title: document.getElementById('inspector-title')?.innerText || '',
      content: document.getElementById('inspector-content')?.innerText || '',
      panelText: inspEl.innerText || ''
    };
  });
  assert.equal(inspectorMetrics.inspectorLeft >= inspectorMetrics.canvasRight - 2, true, 'Inspector must not overlap the BPMN canvas');
  assert.equal(inspectorMetrics.elementIdAttr, 'Activity_ReceivePaymentConfirmation', 'Inspector must track inspected element');
  assert.equal(inspectorMetrics.typeText, 'Задача получения (Receive Task)', `Inspector type must be localized, got: "${inspectorMetrics.typeText}"`);
  assert.notEqual(inspectorMetrics.typeTextTransform, 'uppercase', 'Inspector type badge must not use CSS uppercase');
  assert.equal(inspectorMetrics.title.includes('Получить подтверждение оплаты от СК'), true, 'Inspector must show human element title');
  assert.equal(inspectorMetrics.panelText.includes('R3'), true, 'Inspector must display linked risk R3');
  assert.equal(inspectorMetrics.content.includes('отказа карты/3DS'), true, 'Inspector must mention the explicit card/3DS decline branch');
  assert.equal(RAW_XML_CODE_RE.test(inspectorMetrics.content), false, `Inspector must not contain raw XML codes: ${inspectorMetrics.content}`);

  await page.locator('#bpmn-canvas g.djs-connection[data-element-id="Flow_ConfirmToSave"]').click({ force: true });
  await page.waitForSelector('#inspector-panel[data-element-id="Flow_ConfirmToSave"]');
  assert.equal((await page.locator('#inspector-type').innerText()).trim(), 'Поток управления (Sequence Flow)', 'Sequence flow type must be localized');

  await page.locator('#bpmn-canvas g.djs-element[data-element-id="BoundaryEvent_PaymentTimeout"]').click({ force: true });
  await page.waitForSelector('#inspector-panel[data-element-id="BoundaryEvent_PaymentTimeout"]');
  assert.equal((await page.locator('#inspector-content').innerText()).includes('reconciliation'), true, 'Payment timer inspector must explain async reconciliation');
  await page.click('#btn-close-inspector');
  await page.click('#btn-clear-risk');

  // 13. R6 camera captures both the account DB and the email message flow
  await page.click('#risk-chip-R6');
  await page.waitForTimeout(700);
  let emailInView = await elementInsideCanvas('MessageFlow_PolicyEmail');
  assert.equal(emailInView.ok, true, `R6 must bring MessageFlow_PolicyEmail into #bpmn-canvas view: ${JSON.stringify(emailInView)}`);
  const dbInView = await elementInsideCanvas('DataStoreRef_AccountDB');
  assert.equal(dbInView.ok, true, `R6 must bring DataStoreRef_AccountDB into view: ${JSON.stringify(dbInView)}`);
  assert.equal(await hasClass('DataStoreRef_AccountDB', 'bpmn-node-risk'), true, 'R6 must highlight the account DB');

  await page.locator('#bpmn-canvas g.djs-element[data-element-id="DataStoreRef_AccountDB"]').click({ force: true });
  await page.waitForSelector('#inspector-panel[data-element-id="DataStoreRef_AccountDB"]');
  await page.waitForTimeout(700);
  emailInView = await elementInsideCanvas('MessageFlow_PolicyEmail');
  assert.equal(emailInView.ok, true, `With Inspector open, R6 must keep MessageFlow_PolicyEmail in view: ${JSON.stringify(emailInView)}`);
  assert.equal((await page.locator('#inspector-type').innerText()).trim(), 'Хранилище данных (Data Store)', 'Data store type must be localized');
  assert.equal(RAW_XML_CODE_RE.test(await page.locator('#inspector-content').innerText()), false, 'R6 inspector must not contain raw XML codes');
  await assertNoOverflow('R6 + inspector');
  await page.screenshot({ path: resolve(screenshotsDir, '03-risk-and-inspector.png') });
  await page.click('#btn-close-inspector');

  // 14. One-Pager tab: 4 blockers, no space before period, contrast arrows, word-for-word sync with ONE_PAGER.md
  await page.click('#tab-onepager');
  await page.waitForSelector('#onepager-view:not(.is-hidden)');
  await page.waitForTimeout(250);
  await assertNoOverflow('One-Pager');
  const onePagerText = await page.locator('#onepager-sheet').innerText();
  assert.equal(RAW_XML_CODE_RE.test(onePagerText), false, `One-Pager tab must not contain raw XML codes`);
  assert.equal(await page.locator('#onepager-risks-tbody .risk-priority.is-blocker').count(), 4, 'One-Pager must show 4 launch blockers');
  assert.equal(await page.locator('#onepager-risks-tbody .risk-priority.is-high').count(), 2, 'One-Pager must show 2 high risks');
  assert.equal(/R4\s+\./.test(onePagerText), false, 'No space before the period after R4');
  assert.equal(onePagerText.includes('3 примера из 12 подключенных СК') && onePagerText.includes('10-15 СК'), true, 'One-Pager must align insurer counts');
  for (const needle of ['return_url', 'polling/SSE', 'reconciliation', 'HMAC/JWS', 'session_id', '4015-1', '211-ФЗ', 'правому коридору']) {
    assert.equal(onePagerText.includes(needle), true, `One-Pager assumptions must mention «${needle}»`);
  }
  const arrowColor = await page.evaluate(() => getComputedStyle(document.querySelector('.op-row-arrow')).color);
  assert.equal(arrowColor, 'rgb(107, 114, 128)', `↗ arrows must use contrast #6B7280, got ${arrowColor}`);

  const webRisks = await page.evaluate(() =>
    Array.from(document.querySelectorAll('#onepager-risks-tbody tr')).map((row) => {
      const tds = row.querySelectorAll('td');
      const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim();
      return {
        code: row.dataset.riskCode,
        priority: norm(tds[0].querySelector('.risk-priority')?.innerText),
        title: norm(tds[0].querySelector(':scope > div:last-child')?.innerText),
        nodes: norm(tds[1].innerText),
        breaks: norm(tds[2].innerText),
        mitigation: norm(tds[3].innerText)
      };
    })
  );
  assert.equal(webRisks.length, 6, 'Web One-Pager must render 6 risks');
  for (const md of mdRisks) {
    const web = webRisks.find((r) => r.code === md.code);
    assert.ok(web, `Web One-Pager is missing ${md.code}`);
    for (const key of ['priority', 'title', 'nodes', 'breaks', 'mitigation']) {
      assert.equal(web[key], md[key], `${md.code}.${key} differs between ONE_PAGER.md and the web tab:\n  md:  ${md[key]}\n  web: ${web[key]}`);
    }
  }
  await page.screenshot({ path: resolve(screenshotsDir, '04-one-pager.png'), fullPage: true });

  // 15. Print A4 PDF: strictly 1 page of A4 size
  const pdfPath = resolve(screenshotsDir, 'one-pager-a4.pdf');
  await page.pdf({
    path: pdfPath,
    format: 'A4',
    printBackground: true,
    margin: { top: '10mm', right: '10mm', bottom: '10mm', left: '10mm' }
  });
  const pdfText = readFileSync(pdfPath).toString('latin1');
  const pageMatches = pdfText.match(/\/Type\s*\/Page\b/g) || [];
  assert.equal(pageMatches.length, 1, `Expected strictly 1 A4 page in PDF, got ${pageMatches.length}`);
  const mediaBox = pdfText.match(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/);
  assert.ok(mediaBox, 'PDF must declare a MediaBox');
  assert.equal(Math.abs(Number(mediaBox[1]) - 595) < 3 && Math.abs(Number(mediaBox[2]) - 842) < 3, true, `PDF page must be A4, got ${mediaBox[1]}x${mediaBox[2]}`);

  assert.equal(consoleErrors.length, 0, `Console errors found: ${consoleErrors.join('; ')}`);
  assert.equal(pageErrors.length, 0, `Page errors found: ${pageErrors.join('; ')}`);

  console.log('Simulator verification PASS:');
  console.log('  - 0 console/page errors, 0 horizontal overflow, 0 Unicode dashes, 0 raw XML codes in UI and AI log');
  console.log('  - No brand/home-path leaks; server sends nosniff and blocks traversal');
  console.log('  - Byte-for-byte .bpmn and bundle-data.js fidelity verified');
  console.log('  - 152-FZ consent (operator, NSIS, revocation) gate + stepper/trace auto-consent verified');
  console.log('  - Bug 1: showcase timeout -> Назад -> «Оформить» -> payment init (happy + retry) verified');
  console.log('  - KID gate -> payment page -> payment timeout -> Назад -> «Подтвердить оплату» -> LK verified');
  console.log('  - Bug 2: «Сброс» restores preset route and clears 152-FZ/KID consents verified');
  console.log('  - R2 highlights policy selection; R6 keeps email message flow inside #bpmn-canvas (with Inspector) verified');
  console.log('  - «Вместить» present, no «Fit»; One-Pager 4 blockers + ONE_PAGER.md word-for-word sync verified');
  console.log(`  - One-Pager A4 PDF verified: ${pageMatches.length} page, ${mediaBox[1]}x${mediaBox[2]} pt (${pdfPath})`);
  console.log(`  - 6 screenshots saved in ${screenshotsDir}`);
} finally {
  if (browser) await browser.close();
  if (server) server.close();
}
