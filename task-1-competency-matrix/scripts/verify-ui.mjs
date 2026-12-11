import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, "..");
const distDir = path.join(projectRoot, "dist");
const artifactsDir = path.join(projectRoot, "artifacts");

const EXPECTED_HEADER_TITLE = "Тестовое задание · Процессный аналитик Senior";
const EXPECTED_SUBTITLE = "Матрица компетенций команды процессного анализа";
const EXPECTED_BADGE = "Синтетические данные - 10 аналитиков";

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
};

function createStaticServer(rootDir) {
  return http.createServer(async (req, res) => {
    try {
      const requestUrl = new URL(req.url ?? "/", "http://127.0.0.1");
      let relPath = decodeURIComponent(requestUrl.pathname);
      if (relPath === "/") {
        relPath = "/index.html";
      }

      const resolvedPath = path.resolve(rootDir, `.${relPath}`);
      if (
        !resolvedPath.startsWith(rootDir + path.sep) &&
        resolvedPath !== rootDir
      ) {
        res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Forbidden");
        return;
      }

      let targetPath = resolvedPath;
      let stat = await fs.stat(targetPath).catch(() => null);
      if (!stat || !stat.isFile()) {
        if (!path.extname(relPath)) {
          targetPath = path.join(rootDir, "index.html");
          stat = await fs.stat(targetPath).catch(() => null);
        }
      }

      if (!stat || !stat.isFile()) {
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Not Found");
        return;
      }

      const ext = path.extname(targetPath).toLowerCase();
      const contentType = MIME_TYPES[ext] ?? "application/octet-stream";
      const body = await fs.readFile(targetPath);

      res.writeHead(200, { "Content-Type": contentType });
      res.end(body);
    } catch (error) {
      res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      res.end(error instanceof Error ? error.message : "Internal Server Error");
    }
  });
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

async function readStreamToString(stream) {
  const chunks = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks).toString("utf-8");
}

async function main() {
  const distStat = await fs.stat(distDir).catch(() => null);
  if (!distStat || !distStat.isDirectory()) {
    throw new Error(`Build directory not found: ${distDir}`);
  }

  const distHtml = await fs.readFile(path.join(distDir, "index.html"), "utf-8");
  assert(
    distHtml.includes("Content-Security-Policy") &&
      distHtml.includes("form-action 'none'"),
    "Production dist/index.html missing strict CSP with form-action 'none'"
  );
  const srcHtml = await fs.readFile(path.join(projectRoot, "index.html"), "utf-8");
  assert(
    !srcHtml.includes("Content-Security-Policy"),
    "Root index.html should not hardcode CSP so npm run dev HMR works"
  );

  await fs.mkdir(artifactsDir, { recursive: true });

  const server = createStaticServer(distDir);
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve());
  });

  const address = server.address();
  if (!address || typeof address === "string") {
    server.close();
    throw new Error("Failed to bind HTTP server port");
  }

  const baseUrl = `http://127.0.0.1:${address.port}`;
  let browser;

  try {
    browser = await chromium.launch({
      executablePath: "/usr/bin/google-chrome",
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
    });

    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      acceptDownloads: true,
    });
    const page = await context.newPage();

    const consoleErrors = [];
    const pageErrors = [];
    const failedRequests = [];
    const externalRequests = [];

    page.on("request", (req) => {
      const url = req.url();
      if (
        !url.startsWith(baseUrl) &&
        !url.startsWith("data:") &&
        !url.startsWith("blob:")
      ) {
        externalRequests.push(`${req.method()} ${url}`);
      }
    });

    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });

    page.on("pageerror", (err) => {
      pageErrors.push(err.message);
    });

    page.on("requestfailed", (req) => {
      failedRequests.push(
        `${req.method()} ${req.url()} (${req.failure()?.errorText ?? "failed"})`
      );
    });

    page.on("response", (res) => {
      if (res.status() >= 400) {
        failedRequests.push(`${res.status()} ${res.url()}`);
      }
    });

    await page.goto(baseUrl, { waitUntil: "networkidle" });
    await page.waitForTimeout(260);

    // 1. Manager overview (1440x900)
    const headerText = await page.locator("header").innerText();
    assert(
      headerText.includes(EXPECTED_HEADER_TITLE),
      "Missing neutral header title"
    );
    assert(headerText.includes(EXPECTED_SUBTITLE), "Missing header subtitle");
    assert(
      headerText.includes(EXPECTED_BADGE),
      "Missing synthetic data badge"
    );

    const managerRowCount = await page
      .locator('[data-testid^="matrix-row-"]')
      .count();
    assert(
      managerRowCount === 10,
      `Expected 10 employee rows, got ${managerRowCount}`
    );

    const shownCounterText = await page
      .getByTestId("matrix-shown-counter")
      .innerText();
    assert(
      shownCounterText.includes("10 из 10") &&
        shownCounterText.includes("12 из 12"),
      `Unexpected matrix-shown-counter text: ${shownCounterText}`
    );

    const bfCardText = await page
      .getByTestId("trigger-filter-bus_factor")
      .innerText();
    const gapCardText = await page
      .getByTestId("trigger-filter-critical_core_gap")
      .innerText();
    const sysCardText = await page
      .getByTestId("trigger-filter-systemic_failure")
      .innerText();
    const potCardText = await page
      .getByTestId("trigger-filter-potential_calibration")
      .innerText();

    assert(bfCardText.includes("2"), `Expected Bus Factor=2, got: ${bfCardText}`);
    assert(
      (await page.getByTestId("bus-factor-stale-warning").count()) === 0,
      "False AI-TTL stale warning detected on Bus Factor card (fw_six_sigma has 12m TTL)"
    );
    assert(
      gapCardText.includes("5"),
      `Expected Critical Core Gap=5, got: ${gapCardText}`
    );
    assert(
      sysCardText.includes("2"),
      `Expected Systemic Failure=2, got: ${sysCardText}`
    );
    assert(
      potCardText.includes("2"),
      `Expected Potential Calibration=2, got: ${potCardText}`
    );

    const managerHeaderHeight = await page
      .locator("header")
      .evaluate((el) => el.getBoundingClientRect().height);

    // Verify all 12 columns fit in 1440x900 without horizontal scroll inside table container
    const matrixFitCheck = await page.evaluate(() => {
      const container = document.querySelector(
        '[data-testid="heatmap-scroll-container"]'
      );
      const lastCol = document.querySelector(
        '[data-testid="competency-header-soft_adaptability"]'
      );
      const badges = Array.from(
        document.querySelectorAll('[data-testid^="competency-badges-"]')
      ).map((el) => el.getBoundingClientRect().bottom);
      const minBottom = Math.min(...badges);
      const maxBottom = Math.max(...badges);
      const searchEl = document.querySelector('[data-testid="filter-search"]');
      return {
        scrollWidth: container?.scrollWidth ?? 0,
        clientWidth: container?.clientWidth ?? 0,
        containerRight: container?.getBoundingClientRect().right ?? 0,
        lastColRight: lastCol?.getBoundingClientRect().right ?? 0,
        badgeCount: badges.length,
        badgeBottomDelta: maxBottom - minBottom,
        searchWidth: searchEl?.getBoundingClientRect().width ?? 0,
      };
    });
    assert(
      matrixFitCheck.scrollWidth <= matrixFitCheck.clientWidth + 2,
      `Table overflows horizontally at 1440x900: scrollWidth=${matrixFitCheck.scrollWidth}, clientWidth=${matrixFitCheck.clientWidth}`
    );
    assert(
      matrixFitCheck.lastColRight <= matrixFitCheck.containerRight + 2,
      `12th column clipped at 1440x900: lastColRight=${matrixFitCheck.lastColRight}, containerRight=${matrixFitCheck.containerRight}`
    );
    assert(
      matrixFitCheck.badgeCount === 12 && matrixFitCheck.badgeBottomDelta <= 2,
      `Competency header badges not aligned on bottom line: count=${matrixFitCheck.badgeCount}, delta=${matrixFitCheck.badgeBottomDelta}px`
    );
    assert(
      matrixFitCheck.searchWidth >= 200,
      `Search input too narrow: ${matrixFitCheck.searchWidth}px`
    );

    await page.screenshot({
      path: path.join(artifactsDir, "01-manager-overview.png"),
      fullPage: true,
    });

    // 2. What-If stress test preset
    await page.getByTestId("preset-stress-test").click();
    await page.waitForTimeout(260);

    // Verify excluded row e01 has desaturated neutral styling
    const excludedCellBg = await page
      .getByTestId("cell-e01-fw_bpmn")
      .evaluate((el) => window.getComputedStyle(el).backgroundColor);
    assert(
      excludedCellBg === "rgb(236, 236, 233)",
      `Excluded row cell should have #ECECE9 (rgb(236, 236, 233)), got ${excludedCellBg}`
    );

    const diffBannerText = await page
      .getByTestId("what-if-diff-banner")
      .innerText();
    assert(
      diffBannerText.includes("What-If Diff") &&
        diffBannerText.includes("Елена Морозова") &&
        diffBannerText.includes("+1"),
      `Unexpected What-If Diff banner: ${diffBannerText}`
    );
    assert(
      (await page.getByTestId("what-if-restore-e01").count()) === 1,
      "Expected individual restore chip for e01 in What-If Diff banner"
    );

    const bfStressText = await page
      .getByTestId("trigger-filter-bus_factor")
      .innerText();
    assert(
      bfStressText.includes("3"),
      `Expected Bus Factor=3 after stress test, got: ${bfStressText}`
    );
    const llmHeaderText = await page
      .getByTestId("competency-header-it_llm_security")
      .innerText();
    assert(
      llmHeaderText.includes("What-If") &&
        llmHeaderText.includes("ИБ корпоративных LLM"),
      `Expected What-If badge and shortName on it_llm_security header, got: ${llmHeaderText}`
    );

    await page.screenshot({
      path: path.join(artifactsDir, "02-what-if-stress-test.png"),
      fullPage: true,
    });

    // Verify individual restore chip works even when active trigger hides excluded person
    await page.getByTestId("trigger-filter-critical_core_gap").click();
    await page.waitForTimeout(160);
    await page.getByTestId("exclude-switch-e04").click();
    await page.waitForTimeout(160);
    assert(
      (await page.getByTestId("matrix-row-e04").count()) === 0,
      "Expected excluded e04 to leave critical_core_gap filtered view"
    );
    assert(
      (await page.getByTestId("what-if-restore-e04").count()) === 1,
      "Expected individual restore chip what-if-restore-e04 when e04 is hidden by trigger filter"
    );
    await page.getByTestId("what-if-restore-e04").click();
    await page.waitForTimeout(160);
    assert(
      (await page.getByTestId("matrix-row-e04").count()) === 1,
      "Expected e04 to return after clicking individual restore chip"
    );

    // 3. Reset via header button, open formula on trigger, open Olga Kuznetsova Drawer + copy agenda
    await page.getByTestId("header-reset-btn").click();
    await page.waitForTimeout(260);

    await page.getByTestId("formula-toggle-bus_factor").click();
    await page.waitForTimeout(150);
    const formulaText = await page
      .getByTestId("formula-body-bus_factor")
      .innerText();
    assert(
      formulaText.includes("carriers(c)") && formulaText.includes("Игорь Лебедев"),
      `Unexpected formula body: ${formulaText}`
    );

    await page.getByTestId("employee-name-btn-e05").click();
    await page.waitForTimeout(320);

    const drawerText = await page.getByTestId("employee-drawer").innerText();
    assert(
      drawerText.includes("Ольга Кузнецова") &&
        drawerText.includes("Факт vs Цель") &&
        drawerText.includes("Подтверждающие артефакты") &&
        drawerText.includes("Коллеги уровня 3-4 для обмена опытом"),
      "Employee Drawer missing required blocks"
    );
    assert(
      !drawerText.includes("Δ-"),
      "Employee Drawer still contains deprecated Δ- notation"
    );

    const drawerWidth = await page
      .getByTestId("employee-drawer")
      .evaluate((el) => el.getBoundingClientRect().width);
    assert(
      drawerWidth >= 480 && drawerWidth <= 510,
      `Expected EmployeeDrawer width ~500px, got ${drawerWidth}px`
    );

    await page.screenshot({
      path: path.join(artifactsDir, "03-employee-drawer.png"),
      fullPage: false,
    });

    await page.getByTestId("copy-agenda-btn").click();
    await page.waitForTimeout(160);
    if ((await page.getByTestId("agenda-preview").count()) === 0) {
      await page.getByTestId("toggle-agenda-preview-btn").click();
      await page.waitForTimeout(160);
    }
    const agendaText = await page.getByTestId("agenda-preview").innerText();
    assert(
      agendaText.includes("Повестка 1-on-1: Ольга Кузнецова") &&
        agendaText.includes("Корпоративный вайбкодинг"),
      "Agenda preview missing expected content"
    );

    // Close Employee Drawer and verify e07 shows growth zones on level 3
    await page.keyboard.press("Escape");
    await page.waitForTimeout(220);

    await page.getByTestId("employee-name-btn-e07").click();
    await page.waitForTimeout(220);
    const e07DrawerText = await page.getByTestId("employee-drawer").innerText();
    assert(
      e07DrawerText.includes("Максим Орлов") &&
        e07DrawerText.includes("Зоны роста на уровень 3 (коллеги 3-4)"),
      "Expected Максим Орлов drawer to display growth zones to level 3"
    );
    await page.keyboard.press("Escape");
    await page.waitForTimeout(220);

    // 4. Click column header "Безопасная работа с корпоративными LLM..."
    await page.getByTestId("competency-header-it_llm_security").click();
    await page.waitForTimeout(260);

    const compSheetText = await page.getByTestId("competency-sheet").innerText();
    assert(
      compSheetText.includes("Безопасная работа с корпоративными LLM") &&
        compSheetText.includes("Поведенческая шкала BARS (0-4)") &&
        compSheetText.includes("Елена Морозова") &&
        compSheetText.includes("Анна Соколова"),
      "Competency Sheet missing BARS 0-4 or carriers"
    );

    const sheetWidth = await page
      .getByTestId("competency-sheet")
      .evaluate((el) => el.getBoundingClientRect().width);
    assert(
      sheetWidth >= 480 && sheetWidth <= 510,
      `Expected CompetencySheet width ~500px, got ${sheetWidth}px`
    );

    const barsBadgeColors = await page.evaluate(() => {
      return [0, 1, 2, 3, 4].map((lvl) => {
        const el = document.querySelector(
          `[data-testid="bars-level-badge-${lvl}"]`
        );
        return el ? window.getComputedStyle(el).backgroundColor : null;
      });
    });
    assert(
      new Set(barsBadgeColors).size === 5 && !barsBadgeColors.includes(null),
      `BARS 0-4 badges must have 5 distinct colors matching legend, got ${JSON.stringify(barsBadgeColors)}`
    );

    await page.screenshot({
      path: path.join(artifactsDir, "04-competency-bars-sheet.png"),
      fullPage: false,
    });

    await page.keyboard.press("Escape");
    await page.waitForTimeout(220);

    // Check Six Sigma CompetencySheet in manager mode has NO false TTL просрочен badge (12m TTL)
    await page.getByTestId("competency-header-fw_six_sigma").click();
    await page.waitForTimeout(220);
    const sixSigmaSheetText = await page.getByTestId("competency-sheet").innerText();
    assert(
      sixSigmaSheetText.includes("Дмитрий Волков") &&
        !sixSigmaSheetText.includes("TTL просрочен") &&
        !sixSigmaSheetText.includes("AI-TTL >180д"),
      "Six Sigma CompetencySheet falsely flagged 12m TTL carrier as stale"
    );
    await page.keyboard.press("Escape");
    await page.waitForTimeout(220);

    // 5. Switch to Employee RBAC view
    await page.getByTestId("role-employee-btn").click();
    await page.waitForTimeout(260);

    const employeeHeaderHeight = await page
      .locator("header")
      .evaluate((el) => el.getBoundingClientRect().height);
    assert(
      Math.abs(employeeHeaderHeight - managerHeaderHeight) <= 4,
      `Employee mode header wrapped onto extra line at 1440x900: manager=${managerHeaderHeight}px, employee=${employeeHeaderHeight}px`
    );

    const empViewRows = await page
      .locator('[data-testid^="matrix-row-"]')
      .count();
    assert(
      empViewRows === 1,
      `Expected exactly 1 employee row in employee RBAC view, got ${empViewRows}`
    );

    assert(
      (await page.getByTestId("preset-bus-factor").count()) === 0 &&
        (await page.getByTestId("preset-stress-test").count()) === 0 &&
        (await page.getByTestId("preset-my-gaps").count()) === 1 &&
        (await page.getByTestId("preset-my-card").count()) === 1,
      "Employee mode must hide manager presets and show employee quick actions"
    );

    const anonRowCount = await page
      .getByTestId("employee-anonymized-team-row")
      .count();
    assert(anonRowCount === 1, "Missing anonymized team summary row");
    const anonRowText = await page
      .getByTestId("employee-anonymized-team-row")
      .innerText();
    assert(
      !anonRowText.includes("чел."),
      `Anonymized team row must not leak exact carrier counts: ${anonRowText}`
    );

    const empHeaderColText = await page
      .getByTestId("competency-header-it_rpa_ai")
      .innerText();
    assert(
      !empHeaderColText.includes("BF:"),
      `Competency column header leaked BF count in employee mode: ${empHeaderColText}`
    );

    const excludeSwitches = await page
      .locator('[data-testid^="exclude-switch-"]')
      .count();
    assert(
      excludeSwitches === 0,
      `Exclude switch must be hidden in employee mode, found ${excludeSwitches}`
    );

    const rootTextEmployee = await page.locator("#root").innerText();
    assert(
      !rootTextEmployee.includes("Senior -> Lead") &&
        !rootTextEmployee.includes("Middle -> Senior"),
      "RBAC violation: nextGrade label leaked into employee mode"
    );

    await page.screenshot({
      path: path.join(artifactsDir, "05-employee-rbac-view.png"),
      fullPage: true,
    });

    // Check RBAC in Employee CompetencySheet: NO peer TTL staleness badges, NO Bus Factor, NO exact peer scores
    await page.getByTestId("competency-header-it_llm_security").click();
    await page.waitForTimeout(220);
    const empCompSheetText = await page.getByTestId("competency-sheet").innerText();
    assert(
      !empCompSheetText.includes("TTL просрочен") &&
        !empCompSheetText.includes("AI-TTL >180д") &&
        !empCompSheetText.includes("Bus Factor") &&
        !empCompSheetText.includes("· уровень"),
      `RBAC violation: CompetencySheet leaked peer TTL, Bus Factor, or exact score in employee mode:\n${empCompSheetText}`
    );
    await page.keyboard.press("Escape");
    await page.waitForTimeout(220);

    // Check RBAC in Employee Drawer: NO exact peer score badges
    await page.getByTestId("employee-name-btn-e05").click();
    await page.waitForTimeout(220);
    const empOwnDrawerText = await page.getByTestId("employee-drawer").innerText();
    assert(
      !empOwnDrawerText.includes("(уровень 3)") &&
        !empOwnDrawerText.includes("(уровень 4)"),
      "RBAC violation: EmployeeDrawer leaked exact peer score (уровень 3/4) in employee mode"
    );
    await page.keyboard.press("Escape");
    await page.waitForTimeout(220);

    // Check RBAC in Employee Methodology tab: anonymized summary only, NO peer gap/TTL surnames or nextGrade
    await page.getByTestId("tab-methodology").click();
    await page.waitForTimeout(220);
    const empDocText = await page.getByTestId("methodology-document").innerText();
    assert(
      empDocText.includes("1. Executive Summary") &&
        empDocText.includes("2. Методология") &&
        empDocText.includes("3. Governance") &&
        empDocText.includes("4. Как использовать карту") &&
        (await page.getByTestId("methodology-employee-summary").count()) === 1,
      "Employee methodology view missing required sections or anonymized summary"
    );
    for (const forbidden of [
      "Дмитрий Волков",
      "Сергей Петров",
      "Татьяна Смирнова",
      "Анна Соколова",
      "Максим Орлов",
      "Ольга Кузнецова",
      "Игорь Лебедев",
      "Елена Морозова",
      "Мария Новикова",
      "Артем Федоров",
      "Калибровка потенциала (",
    ]) {
      assert(
        !empDocText.includes(forbidden),
        `RBAC violation: employee methodology tab leaked "${forbidden}"`
      );
    }
    await page.getByTestId("tab-matrix").click();
    await page.waitForTimeout(220);

    // 5b. Employee mode: empty-table filter reset & header reset must preserve employee RBAC role
    await page.getByTestId("filter-category").click();
    await page.getByRole("option", { name: "Софт-скиллы" }).click();
    await page.getByTestId("filter-gap").click();
    await page
      .getByRole("option", { name: "Критический Gap >= 2 по Ядру" })
      .click();
    await page.waitForTimeout(160);

    const emptyResetBtn = page.getByRole("button", {
      name: "Сбросить фильтры",
    });
    assert(
      (await emptyResetBtn.count()) === 1,
      "Expected empty-table reset button in employee mode for Софт-скиллы + critical_gap"
    );
    await emptyResetBtn.click();
    await page.waitForTimeout(180);

    assert(
      (await page
        .getByTestId("role-employee-btn")
        .getAttribute("aria-pressed")) === "true",
      "RBAC escalation: empty-table reset switched out of employee mode"
    );
    assert(
      (await page.locator('[data-testid^="matrix-row-"]').count()) === 1,
      "Expected 1 employee row after empty-table reset in employee mode"
    );

    await page.getByTestId("header-reset-btn").click();
    await page.waitForTimeout(180);
    assert(
      (await page
        .getByTestId("role-employee-btn")
        .getAttribute("aria-pressed")) === "true",
      "RBAC escalation: header reset switched out of employee mode"
    );
    assert(
      (await page.locator('[data-testid^="matrix-row-"]').count()) === 1,
      "Expected 1 employee row after header reset in employee mode"
    );

    // 5c. Real JSON & CSV downloads directly from Employee mode (zero peer surnames)
    const [empE05CsvDownload] = await Promise.all([
      page.waitForEvent("download"),
      page.getByTestId("export-csv-btn").click(),
    ]);
    const empE05CsvBody = await readStreamToString(
      await empE05CsvDownload.createReadStream()
    );
    assert(
      empE05CsvBody.includes("Ольга Кузнецова") &&
        !empE05CsvBody.includes("potentialCalibration"),
      "Employee e05 CSV export invalid"
    );

    // Switch viewer to e02 (0 gaps -> peerExperts is empty, so 0 peer surnames in both JSON and CSV)
    await page.getByTestId("viewer-employee-select").click();
    await page.getByRole("option", { name: "Анна Соколова (Senior)" }).click();
    await page.waitForTimeout(180);

    const [empJsonDownload] = await Promise.all([
      page.waitForEvent("download"),
      page.getByTestId("export-json-btn").click(),
    ]);
    assert(
      empJsonDownload.suggestedFilename().includes("-employee-"),
      `Expected employee JSON filename, got ${empJsonDownload.suggestedFilename()}`
    );
    const empJsonBody = await readStreamToString(
      await empJsonDownload.createReadStream()
    );
    const parsedEmpJson = JSON.parse(empJsonBody);
    assert(
      parsedEmpJson.roleMode === "employee" &&
        parsedEmpJson.viewerEmployeeId === "e02" &&
        !empJsonBody.includes("nextGrade"),
      "Employee JSON export invalid or leaked nextGrade"
    );

    const [empCsvDownload] = await Promise.all([
      page.waitForEvent("download"),
      page.getByTestId("export-csv-btn").click(),
    ]);
    assert(
      empCsvDownload.suggestedFilename().includes("-employee-"),
      `Expected employee CSV filename, got ${empCsvDownload.suggestedFilename()}`
    );
    const empCsvBody = await readStreamToString(
      await empCsvDownload.createReadStream()
    );
    assert(
      empCsvBody.includes("Анна Соколова") &&
        !empCsvBody.includes("potentialCalibration"),
      "Employee CSV export invalid"
    );

    const peerSurnames = [
      "Морозова",
      "Лебедев",
      "Волков",
      "Кузнецова",
      "Смирнова",
      "Орлов",
      "Новикова",
      "Петров",
      "Федоров",
    ];
    for (const surname of peerSurnames) {
      assert(
        !empE05CsvBody.includes(surname) || surname === "Кузнецова",
        `RBAC violation: employee e05 CSV leaked peer surname "${surname}"`
      );
      assert(
        !empJsonBody.includes(surname),
        `RBAC violation: employee e02 JSON leaked peer surname "${surname}"`
      );
      assert(
        !empCsvBody.includes(surname),
        `RBAC violation: employee e02 CSV leaked peer surname "${surname}"`
      );
    }

    // 6. Test filters (including criticality resetting incompatible competency), reset, and JSON/CSV export downloads
    await page.getByTestId("role-manager-btn").click();
    await page.waitForTimeout(260);

    await page.getByTestId("filter-competency").click();
    await page
      .getByRole("option", { name: "Инструменты и пилоты RPA / AI-автоматизации" })
      .click();
    await page.waitForTimeout(120);
    await page.getByTestId("filter-criticality").click();
    await page.getByRole("option", { name: "Ядро (10)" }).click();
    await page.waitForTimeout(140);
    const compFilterText = await page.getByTestId("filter-competency").innerText();
    assert(
      compFilterText.includes("Все компетенции"),
      `Switching criticality to Core must reset incompatible specialization competency, got: ${compFilterText}`
    );
    await page.getByTestId("header-reset-btn").click();
    await page.waitForTimeout(160);

    await page.getByTestId("filter-search").fill("Волков");
    await page.waitForTimeout(120);
    const filteredRows = await page
      .locator('[data-testid^="matrix-row-"]')
      .count();
    assert(
      filteredRows === 1,
      `Expected 1 row after search filter, got ${filteredRows}`
    );

    await page.getByTestId("header-reset-btn").click();
    await page.waitForTimeout(260);
    const resetRows = await page
      .locator('[data-testid^="matrix-row-"]')
      .count();
    assert(
      resetRows === 10,
      `Expected 10 rows after header reset, got ${resetRows}`
    );

    const [jsonDownload] = await Promise.all([
      page.waitForEvent("download"),
      page.getByTestId("export-json-btn").click(),
    ]);
    assert(
      jsonDownload.suggestedFilename().endsWith(".json"),
      `Expected .json download, got ${jsonDownload.suggestedFilename()}`
    );
    const jsonStream = await jsonDownload.createReadStream();
    const jsonBody = await readStreamToString(jsonStream);
    const parsedJson = JSON.parse(jsonBody);
    assert(
      parsedJson.syntheticData === true &&
        parsedJson.employees?.length === 10 &&
        typeof parsedJson.cbDisclaimer === "string" &&
        parsedJson.cbDisclaimer.includes("бюджета ФОТ"),
      "Exported JSON payload invalid, empty, or missing cbDisclaimer"
    );

    const [csvDownload] = await Promise.all([
      page.waitForEvent("download"),
      page.getByTestId("export-csv-btn").click(),
    ]);
    assert(
      csvDownload.suggestedFilename().endsWith(".csv"),
      `Expected .csv download, got ${csvDownload.suggestedFilename()}`
    );
    const csvStream = await csvDownload.createReadStream();
    const csvBody = await readStreamToString(csvStream);
    assert(
      csvBody.length > 200 && csvBody.includes("Елена Морозова"),
      "Exported CSV payload invalid or empty"
    );

    // 7. Methodology & Governance tab
    await page.getByTestId("tab-methodology").click();
    await page.waitForTimeout(200);
    const docText = await page.getByTestId("methodology-document").innerText();
    assert(
      docText.includes("1. Executive Summary") &&
        docText.includes("2. Методология") &&
        docText.includes("3. Governance") &&
        docText.includes("4. Как использовать карту"),
      "Methodology document missing sections"
    );

    await page.screenshot({
      path: path.join(artifactsDir, "06-methodology-doc.png"),
      fullPage: true,
    });

    // 7b. Executive AI Log tab
    await page.getByTestId("tab-ai-log").click();
    await page.waitForTimeout(200);
    const aiLogText = await page.getByTestId("ai-log-document").innerText();
    assert(
      aiLogText.includes("1. Решения аналитика и ограничения") &&
        aiLogText.includes("2. Какие автопроверки держали качество") &&
        aiLogText.includes("3. Четыре реальные ошибки ИИ") &&
        aiLogText.includes("4. Итоговый маршрут по этапам") &&
        aiLogText.includes("во вкладках") &&
        !aiLogText.includes("в вкладках") &&
        !aiLogText.includes("245 дн.") &&
        !aiLogText.includes("Six Sigma"),
      "AI Log tab missing required sections or contains stale TTL leak or typo"
    );

    await page.screenshot({
      path: path.join(artifactsDir, "07-ai-log.png"),
      fullPage: true,
    });

    // 8. 1366x768 compact laptop screen check (no page-level horizontal overflow)
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.getByTestId("tab-matrix").click();
    await page.waitForTimeout(260);

    const overflowCheck = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    assert(
      overflowCheck.scrollWidth <= overflowCheck.innerWidth,
      `Page horizontal overflow at 1366x768: scrollWidth=${overflowCheck.scrollWidth} > innerWidth=${overflowCheck.innerWidth}`
    );

    await page.screenshot({
      path: path.join(artifactsDir, "smoke.png"),
      fullPage: false,
    });

    assert(
      consoleErrors.length === 0,
      `Console errors detected:\n${consoleErrors.join("\n")}`
    );
    assert(
      pageErrors.length === 0,
      `Page errors detected:\n${pageErrors.join("\n")}`
    );
    assert(
      failedRequests.length === 0,
      `Failed requests detected:\n${failedRequests.join("\n")}`
    );
    assert(
      externalRequests.length === 0,
      `External requests detected:\n${externalRequests.join("\n")}`
    );

    const expectedScreenshots = [
      "01-manager-overview.png",
      "02-what-if-stress-test.png",
      "03-employee-drawer.png",
      "04-competency-bars-sheet.png",
      "05-employee-rbac-view.png",
      "06-methodology-doc.png",
      "07-ai-log.png",
      "smoke.png",
    ];
    for (const file of expectedScreenshots) {
      const stat = await fs.stat(path.join(artifactsDir, file));
      assert(stat.isFile() && stat.size > 0, `Missing screenshot: ${file}`);
    }

    console.log(
      `UI verification passed: ${baseUrl} | 8 screenshots saved in artifacts/ | 0 console/page/network/external errors | JSON & CSV downloads verified`
    );
  } finally {
    if (browser) {
      await browser.close();
    }
    await new Promise((resolve) => server.close(() => resolve()));
  }
}

main().catch((error) => {
  console.error("UI verification failed:", error);
  process.exitCode = 1;
});
