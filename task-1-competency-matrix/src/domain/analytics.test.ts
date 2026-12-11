import { describe, expect, it } from "vitest";
import { MATRIX_DATASET } from "./dataset";
import type { MatrixFilterState } from "./schema";
import {
  applyFilters,
  buildOneOnOneAgenda,
  buildRbacView,
  calculateGap,
  computeWhatIfDiff,
  createDefaultFilterState,
  diffInUtcDays,
  evaluateMatrix,
  getEmployeeDetail,
  getPeerExperts,
  getTargetLevel,
  isCalibrationStale,
} from "./analytics";

const BASE_FILTER: MatrixFilterState = createDefaultFilterState("e05");

describe("analytics.ts primitives & TTL", () => {
  it("computes UTC day differences and differentiated TTL staleness (>180 for 6m, >365 for 12m)", () => {
    expect(diffInUtcDays("2026-12-11", "2026-09-15")).toBe(87);
    expect(diffInUtcDays("2026-12-11", "2026-04-10")).toBe(245);
    expect(diffInUtcDays("2026-12-11", "2026-05-05")).toBe(220);

    // Boundary 180 vs 181 for 6 months
    expect(isCalibrationStale("2026-12-11", "2026-06-14", 6)).toBe(false); // 180 days
    expect(isCalibrationStale("2026-12-11", "2026-06-13", 6)).toBe(true); // 181 days

    // Boundary 365 vs 366 for 12 months
    expect(isCalibrationStale("2026-12-11", "2025-12-11", 12)).toBe(false); // 365 days
    expect(isCalibrationStale("2026-12-11", "2025-12-10", 12)).toBe(true); // 366 days
  });

  it("computes grade target and non-negative gap", () => {
    const bpmn = MATRIX_DATASET.competencies.find((c) => c.id === "fw_bpmn")!;
    expect(getTargetLevel(bpmn, "Middle")).toBe(2);
    expect(getTargetLevel(bpmn, "Senior")).toBe(3);
    expect(getTargetLevel(bpmn, "Lead")).toBe(4);

    expect(calculateGap(1, 3)).toBe(2);
    expect(calculateGap(3, 3)).toBe(0);
    expect(calculateGap(4, 3)).toBe(0);
  });
});

describe("analytics.ts SPEC.md 4.2 golden expectations (10/10 active)", () => {
  it("matches all 4 triggers and stale AI calibration list on full active team", () => {
    const evalResult = evaluateMatrix(MATRIX_DATASET, []);

    expect(evalResult.activeCount).toBe(10);
    expect(evalResult.staleAiCalibrationEmployeeIds).toEqual(["e04", "e06"]);
    expect(evalResult.staleStandardCalibrationEmployeeIds).toEqual([]);

    // 1. Bus Factor <= 1: it_rpa_ai (1: e03) and fw_six_sigma (1: e04)
    expect(evalResult.triggers.busFactor.status).toBe("high");
    expect(evalResult.triggers.busFactor.items).toEqual([
      {
        competencyId: "it_rpa_ai",
        competencyName: "Инструменты и пилоты RPA / AI-автоматизации",
        criticality: "specialization",
        carriersCount: 1,
        severity: "high",
      },
      {
        competencyId: "fw_six_sigma",
        competencyName: "Статистический анализ процессов и Six Sigma (DMAIC)",
        criticality: "specialization",
        carriersCount: 1,
        severity: "high",
      },
    ]);
    // Boundary check: it_llm_security has 2 carriers (e01, e02)
    expect(evalResult.competencyStats.it_llm_security.carriersCount).toBe(2);
    expect(evalResult.competencyStats.it_llm_security.carrierEmployeeIds).toEqual([
      "e01",
      "e02",
    ]);

    // 2. Critical Core Gap >= 2: 5 gaps across 4 employees (e04, e05, e06 x2, e10)
    expect(evalResult.triggers.criticalCoreGap.count).toBe(5);
    expect(evalResult.triggers.criticalCoreGap.affectedEmployeeIds).toEqual([
      "e04",
      "e05",
      "e06",
      "e10",
    ]);
    expect(
      evalResult.triggers.criticalCoreGap.items.map((item) => ({
        employeeId: item.employeeId,
        competencyId: item.competencyId,
        gap: item.gap,
      }))
    ).toEqual([
      { employeeId: "e04", competencyId: "it_llm_security", gap: 2 },
      { employeeId: "e05", competencyId: "it_vibecoding", gap: 2 },
      { employeeId: "e06", competencyId: "it_llm_security", gap: 2 },
      { employeeId: "e06", competencyId: "soft_facilitation", gap: 2 },
      { employeeId: "e10", competencyId: "it_vibecoding", gap: 2 },
    ]);

    // 3. Systemic Failure: threshold ceil(10/2)=5; it_llm_security (6/10), it_vibecoding (5/10)
    expect(evalResult.triggers.systemicFailure.applicable).toBe(true);
    expect(evalResult.triggers.systemicFailure.threshold).toBe(5);
    expect(evalResult.triggers.systemicFailure.items).toEqual([
      {
        competencyId: "it_vibecoding",
        competencyName: "Корпоративный вайбкодинг для поиска аномалий",
        underTargetCount: 5,
        activeCount: 10,
        threshold: 5,
      },
      {
        competencyId: "it_llm_security",
        competencyName: "Безопасная работа с корпоративными LLM и гигиена данных",
        underTargetCount: 6,
        activeCount: 10,
        threshold: 5,
      },
    ]);

    // 4. Potential Calibration: e02 (Senior -> Lead, 4 comp) and e07 (Middle -> Senior, 5 comp)
    expect(evalResult.triggers.potentialCalibration.blockedStaleItems).toEqual([]);
    expect(evalResult.triggers.potentialCalibration.items).toEqual([
      {
        employeeId: "e02",
        employeeName: "Анна Соколова",
        currentGrade: "Senior",
        nextGrade: "Lead",
        coreClosedCount: 10,
        exceededCoreCompetencyIds: [
          "fw_bpmn",
          "fw_improvement",
          "soft_systems",
          "soft_communication",
        ],
        aiCalibrationStale: false,
        standardCalibrationStale: false,
      },
      {
        employeeId: "e07",
        employeeName: "Максим Орлов",
        currentGrade: "Middle",
        nextGrade: "Senior",
        coreClosedCount: 10,
        exceededCoreCompetencyIds: [
          "it_jira_confluence",
          "it_vibecoding",
          "fw_bpmn",
          "soft_systems",
          "soft_adaptability",
        ],
        aiCalibrationStale: false,
        standardCalibrationStale: false,
      },
    ]);
  });
});

describe("analytics.ts what-if exclusions & boundary conditions", () => {
  it("excluding e03 turns it_rpa_ai into Bus Factor = 0 (critical)", () => {
    const evalResult = evaluateMatrix(MATRIX_DATASET, ["e03"]);
    expect(evalResult.activeCount).toBe(9);
    const rpa = evalResult.triggers.busFactor.items.find(
      (i) => i.competencyId === "it_rpa_ai"
    );
    expect(rpa).toEqual({
      competencyId: "it_rpa_ai",
      competencyName: "Инструменты и пилоты RPA / AI-автоматизации",
      criticality: "specialization",
      carriersCount: 0,
      severity: "critical",
    });
    expect(evalResult.triggers.busFactor.status).toBe("critical");
  });

  it("excluding e01 turns it_llm_security into Bus Factor = 1 (high)", () => {
    const evalResult = evaluateMatrix(MATRIX_DATASET, ["e01"]);
    const llmSec = evalResult.triggers.busFactor.items.find(
      (i) => i.competencyId === "it_llm_security"
    );
    expect(llmSec).toEqual({
      competencyId: "it_llm_security",
      competencyName: "Безопасная работа с корпоративными LLM и гигиена данных",
      criticality: "core",
      carriersCount: 1,
      severity: "high",
    });
  });

  it("excluding all 10 employees (|A| = 0) yields no_active without NaN or errors", () => {
    const allIds = MATRIX_DATASET.employees.map((e) => e.id);
    const evalResult = evaluateMatrix(MATRIX_DATASET, allIds);

    expect(evalResult.activeCount).toBe(0);
    expect(evalResult.triggers.busFactor.status).toBe("no_active");
    expect(evalResult.triggers.busFactor.items).toEqual([]);
    expect(evalResult.triggers.systemicFailure.applicable).toBe(false);
    expect(evalResult.triggers.systemicFailure.threshold).toBeNull();
    expect(evalResult.triggers.systemicFailure.items).toEqual([]);
    expect(evalResult.triggers.criticalCoreGap.count).toBe(0);
    expect(evalResult.triggers.potentialCalibration.items).toEqual([]);
    expect(evalResult.competencyStats.it_rpa_ai.busFactorStatus).toBe("no_active");
  });

  it("with |A| <= 2 systemicFailure.applicable is false and items are empty", () => {
    const nineExcluded = MATRIX_DATASET.employees
      .filter((e) => e.id !== "e10")
      .map((e) => e.id);
    const eval1 = evaluateMatrix(MATRIX_DATASET, nineExcluded);

    expect(eval1.activeCount).toBe(1);
    expect(eval1.triggers.systemicFailure.applicable).toBe(false);
    expect(eval1.triggers.systemicFailure.threshold).toBeNull();
    expect(eval1.triggers.systemicFailure.items).toEqual([]);

    const eightExcluded = MATRIX_DATASET.employees
      .filter((e) => e.id !== "e09" && e.id !== "e10")
      .map((e) => e.id);
    const eval2 = evaluateMatrix(MATRIX_DATASET, eightExcluded);

    expect(eval2.activeCount).toBe(2);
    expect(eval2.triggers.systemicFailure.applicable).toBe(false);
    expect(eval2.triggers.systemicFailure.threshold).toBeNull();
    expect(eval2.triggers.systemicFailure.items).toEqual([]);
  });

  it("computes odd/even |A| systemicFailure thresholds for |A| = 9 and |A| = 3", () => {
    // |A| = 9 (exclude e03): threshold = ceil(9/2) = 5
    const eval9 = evaluateMatrix(MATRIX_DATASET, ["e03"]);
    expect(eval9.activeCount).toBe(9);
    expect(eval9.triggers.systemicFailure.threshold).toBe(5);
    expect(
      eval9.triggers.systemicFailure.items.map((i) => i.competencyId)
    ).toEqual(["it_vibecoding", "it_llm_security"]);

    // |A| = 3 (only e08, e09, e10 active): threshold = ceil(3/2) = 2
    const keep3 = new Set(["e08", "e09", "e10"]);
    const eval3 = evaluateMatrix(
      MATRIX_DATASET,
      MATRIX_DATASET.employees.filter((e) => !keep3.has(e.id)).map((e) => e.id)
    );
    expect(eval3.activeCount).toBe(3);
    expect(eval3.triggers.systemicFailure.applicable).toBe(true);
    expect(eval3.triggers.systemicFailure.threshold).toBe(2);
    expect(
      eval3.triggers.systemicFailure.items.some(
        (i) => i.competencyId === "it_vibecoding"
      )
    ).toBe(true);
  });

  it("enforces potentialCalibration thresholds (5 for Middle->Senior, 3 for Senior->Lead) and blocks stale candidates", () => {
    // 1. Middle with 9/10 core -> not_ready
    const ds9of10 = structuredClone(MATRIX_DATASET);
    ds9of10.employees.find((e) => e.id === "e07")!.scores.it_llm_security = 1;
    expect(
      getEmployeeDetail(ds9of10, "e07")!.potentialCalibration.status
    ).toBe("not_ready");

    // 2. Middle with 10/10 core + only 4 exceeded -> not_ready
    const ds4exceeded = structuredClone(MATRIX_DATASET);
    ds4exceeded.employees.find((e) => e.id === "e07")!.scores.soft_adaptability = 2;
    const pot4 = getEmployeeDetail(ds4exceeded, "e07")!.potentialCalibration;
    expect(pot4.status).toBe("not_ready");
    expect(pot4.eligible).toBe(false);
    expect(pot4.exceededCoreCompetencyIds).toHaveLength(4);

    // 3. Senior with 10/10 core + only 2 exceeded -> not_ready
    const dsSenior2 = structuredClone(MATRIX_DATASET);
    const e02s2 = dsSenior2.employees.find((e) => e.id === "e02")!;
    e02s2.scores.fw_bpmn = 3;
    e02s2.scores.fw_improvement = 3;
    const potS2 = getEmployeeDetail(dsSenior2, "e02")!.potentialCalibration;
    expect(potS2.status).toBe("not_ready");
    expect(potS2.exceededCoreCompetencyIds).toHaveLength(2);

    // 4. Senior with 10/10 core + 3 exceeded -> calibration_candidate
    const dsSenior3 = structuredClone(MATRIX_DATASET);
    dsSenior3.employees.find((e) => e.id === "e02")!.scores.fw_bpmn = 3;
    const potS3 = getEmployeeDetail(dsSenior3, "e02")!.potentialCalibration;
    expect(potS3.status).toBe("calibration_candidate");
    expect(potS3.eligible).toBe(true);
    expect(potS3.exceededCoreCompetencyIds).toHaveLength(3);

    // 5. Lead (e01) -> always not_ready
    expect(
      getEmployeeDetail(MATRIX_DATASET, "e01")!.potentialCalibration.status
    ).toBe("not_ready");

    // 6. Candidate blocked when AI TTL > 180d (e07 -> 181d)
    const dsAiStale = structuredClone(MATRIX_DATASET);
    dsAiStale.employees.find((e) => e.id === "e07")!.lastCalibrationDate =
      "2026-06-13";
    const evalAiStale = evaluateMatrix(dsAiStale, []);
    expect(
      evalAiStale.triggers.potentialCalibration.items.map((i) => i.employeeId)
    ).toEqual(["e02"]);
    expect(
      evalAiStale.triggers.potentialCalibration.blockedStaleItems.map(
        (i) => i.employeeId
      )
    ).toEqual(["e07"]);
    expect(
      getEmployeeDetail(dsAiStale, "e07")!.potentialCalibration.status
    ).toBe("blocked_stale");
    expect(
      getEmployeeDetail(dsAiStale, "e07")!.potentialCalibration.eligible
    ).toBe(false);

    // 7. Candidate blocked when standard TTL > 365d (e02 -> 366d)
    const dsStdStale = structuredClone(MATRIX_DATASET);
    dsStdStale.employees.find((e) => e.id === "e02")!.lastCalibrationDate =
      "2025-12-10";
    const evalStdStale = evaluateMatrix(dsStdStale, []);
    expect(evalStdStale.staleStandardCalibrationEmployeeIds).toEqual(["e02"]);
    expect(
      evalStdStale.competencyStats.fw_bpmn.staleCarrierEmployeeIds
    ).toEqual(["e02"]);
    expect(
      evalStdStale.triggers.potentialCalibration.blockedStaleItems.map(
        (i) => i.employeeId
      )
    ).toEqual(["e02"]);
    expect(
      evalStdStale.triggers.potentialCalibration.items.map((i) => i.employeeId)
    ).toEqual(["e07"]);
    const e02Detail = getEmployeeDetail(dsStdStale, "e02")!;
    expect(e02Detail.standardCalibrationStale).toBe(true);
    expect(
      e02Detail.competencyRows.every((row) => row.isStale)
    ).toBe(true);
  });

  it("computes What-If diff for excluding e03, e01, and combined e01+e04", () => {
    const diffE03 = computeWhatIfDiff(MATRIX_DATASET, ["e03"]);
    expect(diffE03.activeCount).toBe(9);
    expect(diffE03.droppedToZeroCompetencyIds).toEqual(["it_rpa_ai"]);
    expect(diffE03.newBusFactorCompetencyIds).toEqual([]);
    expect(diffE03.changedCompetencyIds).toContain("it_rpa_ai");

    const diffE01 = computeWhatIfDiff(MATRIX_DATASET, ["e01"]);
    expect(diffE01.newBusFactorCompetencyIds).toEqual(["it_llm_security"]);
    expect(diffE01.droppedToZeroCompetencyIds).toEqual([]);
    expect(diffE01.changedCompetencyIds).toContain("it_llm_security");

    const diffE01E02E03E04 = computeWhatIfDiff(MATRIX_DATASET, [
      "e01",
      "e02",
      "e03",
      "e04",
    ]);
    expect(diffE01E02E03E04.newSystemicFailureCompetencyIds).toContain(
      "fw_improvement"
    );
    expect(diffE01E02E03E04.droppedToZeroCompetencyIds).toEqual(
      expect.arrayContaining(["it_llm_security", "it_rpa_ai", "fw_six_sigma"])
    );

    const diffResolved = computeWhatIfDiff(MATRIX_DATASET, [
      "e04",
      "e05",
      "e06",
    ]);
    expect(diffResolved.resolvedSystemicFailureCompetencyIds).toContain(
      "it_vibecoding"
    );
  });

  it("returns empty systemic failure diff arrays when |A| <= 2", () => {
    const eightExcluded = MATRIX_DATASET.employees
      .filter((e) => e.id !== "e09" && e.id !== "e10")
      .map((e) => e.id);
    const diff2 = computeWhatIfDiff(MATRIX_DATASET, eightExcluded);
    expect(diff2.activeCount).toBe(2);
    expect(diff2.newSystemicFailureCompetencyIds).toEqual([]);
    expect(diff2.resolvedSystemicFailureCompetencyIds).toEqual([]);

    const nineExcluded = MATRIX_DATASET.employees
      .filter((e) => e.id !== "e10")
      .map((e) => e.id);
    const diff1 = computeWhatIfDiff(MATRIX_DATASET, nineExcluded);
    expect(diff1.activeCount).toBe(1);
    expect(diff1.newSystemicFailureCompetencyIds).toEqual([]);
    expect(diff1.resolvedSystemicFailureCompetencyIds).toEqual([]);

    const allExcluded = MATRIX_DATASET.employees.map((e) => e.id);
    const diff0 = computeWhatIfDiff(MATRIX_DATASET, allExcluded);
    expect(diff0.activeCount).toBe(0);
    expect(diff0.newBusFactorCompetencyIds).toEqual([]);
    expect(diff0.droppedToZeroCompetencyIds).toEqual([]);
    expect(diff0.newSystemicFailureCompetencyIds).toEqual([]);
    expect(diff0.resolvedSystemicFailureCompetencyIds).toEqual([]);
  });
});

describe("analytics.ts peer experts, employee detail, filters & RBAC projection", () => {
  it("returns sorted peer experts (level 3-4) and respects exclusions", () => {
    // For e05 (it_vibecoding = 1, gap 2), active 3+ peers are e03 (4), e02 (3), e01 (3), e07 (3)
    const experts = getPeerExperts(MATRIX_DATASET, "e05", "it_vibecoding", []);
    expect(experts).toEqual([
      { id: "e03", name: "Игорь Лебедев", score: 4 },
      { id: "e02", name: "Анна Соколова", score: 3 },
      { id: "e01", name: "Елена Морозова", score: 3 },
      { id: "e07", name: "Максим Орлов", score: 3 },
    ]);

    // When e03 is excluded for it_rpa_ai, no active 3+ peers remain for e05
    expect(getPeerExperts(MATRIX_DATASET, "e05", "it_rpa_ai", ["e03"])).toEqual([]);
  });

  it("builds EmployeeDetail sorted by gap desc then core before specialization", () => {
    const detail = getEmployeeDetail(MATRIX_DATASET, "e05", []);
    expect(detail).not.toBeNull();
    expect(detail!.coreClosedCount).toBe(7); // gaps in it_vibecoding(2), it_llm_security(1), fw_metrics(1)
    expect(detail!.competencyRows[0]?.competencyId).toBe("it_vibecoding");
    expect(detail!.competencyRows[0]?.gap).toBe(2);
    expect(detail!.competencyRows[0]?.peerExperts.length).toBe(4);
    expect(detail!.competencyRows[detail!.competencyRows.length - 1]?.gap).toBe(0);
  });

  it("filters matrix rows and columns across all 8 applyFilters branches in manager mode", () => {
    const evalResult = evaluateMatrix(MATRIX_DATASET, []);

    // 1. search
    expect(
      applyFilters(MATRIX_DATASET, evalResult, {
        ...BASE_FILTER,
        search: "Волков",
      }).employees.map((e) => e.id)
    ).toEqual(["e04"]);

    // 2. grade
    expect(
      applyFilters(MATRIX_DATASET, evalResult, {
        ...BASE_FILTER,
        grade: "Middle",
      }).employees.map((e) => e.id)
    ).toEqual(["e07", "e08", "e09", "e10"]);

    // 3. categoryId
    expect(
      applyFilters(MATRIX_DATASET, evalResult, {
        ...BASE_FILTER,
        categoryId: "soft_skills",
      }).competencies.map((c) => c.id)
    ).toEqual([
      "soft_systems",
      "soft_facilitation",
      "soft_communication",
      "soft_adaptability",
    ]);

    // 4. competencyId
    expect(
      applyFilters(MATRIX_DATASET, evalResult, {
        ...BASE_FILTER,
        competencyId: "fw_metrics",
      }).competencies.map((c) => c.id)
    ).toEqual(["fw_metrics"]);

    // 5. criticality
    expect(
      applyFilters(MATRIX_DATASET, evalResult, {
        ...BASE_FILTER,
        criticality: "specialization",
      }).competencies.map((c) => c.id)
    ).toEqual(["it_rpa_ai", "fw_six_sigma"]);

    // 6. gapFilter: with_gap & critical_gap
    expect(
      applyFilters(MATRIX_DATASET, evalResult, {
        ...BASE_FILTER,
        gapFilter: "with_gap",
      }).employees.map((e) => e.id)
    ).toEqual(["e03", "e04", "e05", "e06", "e08", "e09", "e10"]);
    expect(
      applyFilters(MATRIX_DATASET, evalResult, {
        ...BASE_FILTER,
        gapFilter: "critical_gap",
      }).employees.map((e) => e.id)
    ).toEqual(["e04", "e05", "e06", "e10"]);

    // 7. activeTrigger: bus_factor, systemic_failure, potential_calibration
    expect(
      applyFilters(MATRIX_DATASET, evalResult, {
        ...BASE_FILTER,
        activeTrigger: "bus_factor",
      }).competencies.map((c) => c.id)
    ).toEqual(["it_rpa_ai", "fw_six_sigma"]);
    expect(
      applyFilters(MATRIX_DATASET, evalResult, {
        ...BASE_FILTER,
        activeTrigger: "systemic_failure",
      }).competencies.map((c) => c.id)
    ).toEqual(["it_vibecoding", "it_llm_security"]);
    const potentialFiltered = applyFilters(MATRIX_DATASET, evalResult, {
      ...BASE_FILTER,
      activeTrigger: "potential_calibration",
    });
    expect(potentialFiltered.employees.map((e) => e.id)).toEqual(["e02", "e07"]);
    expect(potentialFiltered.competencies).toHaveLength(12);

    // 8. Combined critical_core_gap + categoryId / grade / search narrows both rows and columns
    const critSoft = applyFilters(MATRIX_DATASET, evalResult, {
      ...BASE_FILTER,
      activeTrigger: "critical_core_gap",
      categoryId: "soft_skills",
    });
    expect(critSoft.employees.map((e) => e.id)).toEqual(["e06"]);
    expect(critSoft.competencies.map((c) => c.id)).toEqual([
      "soft_facilitation",
    ]);

    const critMiddle = applyFilters(MATRIX_DATASET, evalResult, {
      ...BASE_FILTER,
      activeTrigger: "critical_core_gap",
      grade: "Middle",
    });
    expect(critMiddle.employees.map((e) => e.id)).toEqual(["e10"]);
    expect(critMiddle.competencies.map((c) => c.id)).toEqual([
      "it_vibecoding",
    ]);

    const critSearch = applyFilters(MATRIX_DATASET, evalResult, {
      ...BASE_FILTER,
      activeTrigger: "critical_core_gap",
      search: "Дмитрий",
    });
    expect(critSearch.employees.map((e) => e.id)).toEqual(["e04"]);
    expect(critSearch.competencies.map((c) => c.id)).toEqual([
      "it_llm_security",
    ]);

    // 9. gapFilter critical_gap respects What-If exclusions identically to KPI card
    const evalExclE04 = evaluateMatrix(MATRIX_DATASET, ["e04"]);
    const critGapExclE04 = applyFilters(MATRIX_DATASET, evalExclE04, {
      ...BASE_FILTER,
      gapFilter: "critical_gap",
      excludedEmployeeIds: ["e04"],
    });
    expect(critGapExclE04.employees.map((e) => e.id)).toEqual([
      "e05",
      "e06",
      "e10",
    ]);
  });

  it("does NOT count gap >= 2 on specialization as criticalCoreGap or gapFilter critical_gap", () => {
    const ds = structuredClone(MATRIX_DATASET);
    const sixSigma = ds.competencies.find((c) => c.id === "fw_six_sigma")!;
    sixSigma.targets = { Middle: 3, Senior: 3, Lead: 3 };
    // Clear e04..e10 core critical gaps so only specialization gap>=2 remains on e08
    const e08 = ds.employees.find((e) => e.id === "e08")!;
    e08.scores.fw_six_sigma = 0; // gap 3 on specialization
    const evalDs = evaluateMatrix(ds, []);

    expect(
      evalDs.triggers.criticalCoreGap.items.some(
        (i) => i.competencyId === "fw_six_sigma"
      )
    ).toBe(false);

    const critGapEmployees = applyFilters(ds, evalDs, {
      ...BASE_FILTER,
      competencyId: "fw_six_sigma",
      gapFilter: "critical_gap",
    });
    expect(critGapEmployees.employees).toEqual([]);
  });

  it("normalizes duplicate and phantom excludedEmployeeIds in manager RBAC view", () => {
    const view = buildRbacView(MATRIX_DATASET, {
      ...BASE_FILTER,
      excludedEmployeeIds: ["e03", "e03", "ghost-999"],
    });
    expect(view.roleMode).toBe("manager");
    if (view.roleMode !== "manager") return;
    expect(view.effectiveExcludedIds).toEqual(["e03"]);
    expect(view.evaluation.activeCount).toBe(9);
  });

  it("throws on unknown viewerEmployeeId and supports gapFilter in employee mode without leaking nextGrade or peer artifacts", () => {
    expect(() =>
      buildRbacView(MATRIX_DATASET, {
        ...BASE_FILTER,
        roleMode: "employee",
        viewerEmployeeId: "unknown-id",
      })
    ).toThrow(/Unknown viewerEmployeeId/);

    // e05: not eligible for potential calibration, must NOT see e02/e07 calibration signals or any other employee scores
    const viewE05 = buildRbacView(MATRIX_DATASET, {
      ...BASE_FILTER,
      roleMode: "employee",
      viewerEmployeeId: "e05",
      excludedEmployeeIds: ["e03"], // must be ignored in employee mode
    });

    expect(viewE05.roleMode).toBe("employee");
    if (viewE05.roleMode !== "employee") return;

    expect(viewE05.canToggleExclude).toBe(false);
    expect(viewE05.effectiveExcludedIds).toEqual([]);
    expect(viewE05.visibleEmployees.map((e) => e.id)).toEqual(["e05"]);
    expect(viewE05.personalSummary).toEqual({
      coreClosedCount: 7,
      coreTotalCount: 10,
      criticalGapCount: 1,
      aiCalibrationStale: false,
      standardCalibrationStale: false,
      teamFocusCount: 4,
    });

    const serializedE05 = JSON.stringify(viewE05);
    expect(serializedE05).not.toContain("Мария Новикова");
    expect(serializedE05).not.toContain("Татьяна Смирнова");
    expect(serializedE05).not.toContain("criticalGapEmployeeIds");
    expect(serializedE05).not.toContain("underTargetEmployeeIds");
    expect(serializedE05).not.toContain("busFactorStatus");
    expect(serializedE05).not.toContain("carriersCount");
    expect(serializedE05).not.toContain("nextGrade");
    expect(serializedE05).not.toContain("2026-10-02"); // e02 lastCalibrationDate
    expect(serializedE05).not.toContain("art-e02-1"); // other employee artifact

    // gapFilter in employee mode filters visibleCompetencies
    const viewE05WithGap = buildRbacView(MATRIX_DATASET, {
      ...BASE_FILTER,
      roleMode: "employee",
      viewerEmployeeId: "e05",
      gapFilter: "with_gap",
    });
    if (viewE05WithGap.roleMode === "employee") {
      expect(viewE05WithGap.visibleCompetencies.map((c) => c.id)).toEqual([
        "it_vibecoding",
        "it_llm_security",
        "fw_metrics",
      ]);
      // Drawer detail still keeps full 12 rows
      expect(viewE05WithGap.viewerDetail.competencyRows).toHaveLength(12);
    }

    const viewE05CritGap = buildRbacView(MATRIX_DATASET, {
      ...BASE_FILTER,
      roleMode: "employee",
      viewerEmployeeId: "e05",
      gapFilter: "critical_gap",
    });
    if (viewE05CritGap.roleMode === "employee") {
      expect(viewE05CritGap.visibleCompetencies.map((c) => c.id)).toEqual([
        "it_vibecoding",
      ]);
    }

    // Peer experts (level 3-4) for e05's gaps ARE visible (e.g. e03, e02, e01, e07 for it_vibecoding)
    const vibeRow = viewE05.viewerDetail.competencyRows.find(
      (r) => r.competencyId === "it_vibecoding"
    );
    expect(vibeRow?.peerExperts.map((p) => p.id)).toEqual([
      "e03",
      "e02",
      "e01",
      "e07",
    ]);

    // e02: even though eligible in manager mode, employee RBAC view MUST NOT expose nextGrade or Middle->Senior / Senior->Lead
    const viewE02 = buildRbacView(MATRIX_DATASET, {
      ...BASE_FILTER,
      roleMode: "employee",
      viewerEmployeeId: "e02",
    });
    expect(viewE02.roleMode).toBe("employee");
    if (viewE02.roleMode !== "employee") return;
    expect(viewE02.visibleEmployees.map((e) => e.id)).toEqual(["e02"]);
    expect(viewE02.personalSummary.coreClosedCount).toBe(10);
    expect(viewE02.personalSummary.coreTotalCount).toBe(10);
    const serializedE02 = JSON.stringify(viewE02);
    expect(serializedE02).not.toContain("nextGrade");
    expect(serializedE02).not.toContain("Senior -> Lead");
    expect(serializedE02).not.toContain("Максим Орлов");
  });

  it("builds deterministic 1-on-1 agenda with real gaps, level 3 growth zones, score=0 disclaimer, and RBAC peer formatting", () => {
    const viewE05 = buildRbacView(MATRIX_DATASET, {
      ...BASE_FILTER,
      roleMode: "employee",
      viewerEmployeeId: "e05",
    });
    if (viewE05.roleMode !== "employee") return;

    const agendaEmp = buildOneOnOneAgenda(
      MATRIX_DATASET,
      viewE05.viewerDetail,
      "employee"
    );
    expect(agendaEmp).toContain("Повестка 1-on-1: Ольга Кузнецова (Senior)");
    expect(agendaEmp).toContain("Статус Ядра: 7 из 10 закрыто");
    expect(agendaEmp).toContain("Корпоративный вайбкодинг для поиска аномалий");
    expect(agendaEmp).toContain(
      "Следующий шаг BARS (уровень 2): Самостоятельно генерирует"
    );
    expect(agendaEmp).not.toContain("(уровень 2): 2 -");
    expect(agendaEmp).toContain("Игорь Лебедев");
    expect(agendaEmp).not.toContain("Игорь Лебедев (уровень 4)");
    expect(agendaEmp).toContain("Добровольная опция обмена опытом");
    expect(agendaEmp).not.toContain("Senior -> Lead");

    // Manager agenda keeps exact levels; e07 (Middle, 0 gaps) gets level 3 growth zones
    const detailE07 = getEmployeeDetail(MATRIX_DATASET, "e07", [])!;
    const agendaE07 = buildOneOnOneAgenda(MATRIX_DATASET, detailE07, "manager");
    expect(agendaE07).toContain("Разрывов относительно цели текущего грейда нет");
    expect(agendaE07).not.toContain("участие в кросс-ревью");
    expect(agendaE07).toContain("Зоны роста на уровень 3 (следующий шаг, 5):");
    expect(agendaE07).toContain("Методики оптимизации (Lean, Kaizen, PDCA, TOC) [Ядро]: уровень 2 (цель 3)");
    expect(agendaE07).toContain("Елена Морозова (уровень 4)");

    // Score 0 (e10 on it_vibecoding) clearly marks verifiable artifacts as future reference
    const detailE10 = getEmployeeDetail(MATRIX_DATASET, "e10", [])!;
    const agendaE10 = buildOneOnOneAgenda(MATRIX_DATASET, detailE10, "manager");
    expect(agendaE10).toContain("Ориентир артефактов на перспективу (уровни 2-4, первый шаг - уровень 1)");

    // No gaps case (e02)
    const detailE02 = getEmployeeDetail(MATRIX_DATASET, "e02", [])!;
    const agendaE02 = buildOneOnOneAgenda(MATRIX_DATASET, detailE02, "manager");
    expect(agendaE02).toContain("Разрывов относительно цели текущего грейда нет");
    expect(agendaE02).not.toContain("Senior -> Lead");
  });
});
