import { describe, expect, it } from "vitest";
import {
  ArtifactSchema,
  BarsLevelSchema,
  COMPETENCY_IDS,
  CategoryIdSchema,
  CompetencyIdSchema,
  CriticalitySchema,
  EmployeeSchema,
  GapFilterSchema,
  GradeSchema,
  JsonExportSchema,
  MatrixDatasetSchema,
  MatrixFilterStateSchema,
  RoleModeSchema,
  ScoreSchema,
  TargetScoreSchema,
  TriggerFilterSchema,
  TtlMonthsSchema,
} from "./schema";
import { MATRIX_DATASET } from "./dataset";

describe("schema.ts Zod validation", () => {
  it("validates enum primitives strictly", () => {
    expect(GradeSchema.safeParse("Middle").success).toBe(true);
    expect(GradeSchema.safeParse("Senior").success).toBe(true);
    expect(GradeSchema.safeParse("Lead").success).toBe(true);
    for (const invalidGrade of ["Junior", "Principal", ""]) {
      expect(GradeSchema.safeParse(invalidGrade).success).toBe(false);
    }

    expect(CategoryIdSchema.safeParse("it_systems").success).toBe(true);
    expect(CategoryIdSchema.safeParse("frameworks").success).toBe(true);
    expect(CategoryIdSchema.safeParse("soft_skills").success).toBe(true);
    expect(CategoryIdSchema.safeParse("unknown").success).toBe(false);

    expect(CriticalitySchema.safeParse("core").success).toBe(true);
    expect(CriticalitySchema.safeParse("specialization").success).toBe(true);
    expect(CriticalitySchema.safeParse("optional").success).toBe(false);

    expect(TtlMonthsSchema.safeParse(6).success).toBe(true);
    expect(TtlMonthsSchema.safeParse(12).success).toBe(true);
    expect(TtlMonthsSchema.safeParse(9).success).toBe(false);

    expect(RoleModeSchema.safeParse("manager").success).toBe(true);
    expect(RoleModeSchema.safeParse("employee").success).toBe(true);
    expect(RoleModeSchema.safeParse("admin").success).toBe(false);

    expect(TriggerFilterSchema.safeParse("none").success).toBe(true);
    expect(TriggerFilterSchema.safeParse("bus_factor").success).toBe(true);
    expect(TriggerFilterSchema.safeParse("invalid").success).toBe(false);

    expect(GapFilterSchema.safeParse("all").success).toBe(true);
    expect(GapFilterSchema.safeParse("with_gap").success).toBe(true);
    expect(GapFilterSchema.safeParse("critical_gap").success).toBe(true);
    expect(GapFilterSchema.safeParse("invalid").success).toBe(false);

    expect(CompetencyIdSchema.safeParse("it_llm_security").success).toBe(true);
    expect(CompetencyIdSchema.safeParse("not_a_comp").success).toBe(false);
    expect(COMPETENCY_IDS).toHaveLength(12);
  });

  it("rejects out-of-range and non-integer scores and target scores", () => {
    for (const valid of [0, 1, 2, 3, 4]) {
      expect(ScoreSchema.safeParse(valid).success).toBe(true);
    }
    for (const invalidScore of [5, -1, 2.5, "3", Number.NaN]) {
      expect(ScoreSchema.safeParse(invalidScore).success).toBe(false);
    }

    expect(TargetScoreSchema.safeParse(0).success).toBe(false);
    expect(TargetScoreSchema.safeParse(1).success).toBe(true);
    expect(TargetScoreSchema.safeParse(4).success).toBe(true);
    expect(TargetScoreSchema.safeParse(5).success).toBe(false);
  });

  it("validates separate hard and soft BarsLevelSchema with impactScope for soft skills", () => {
    expect(
      BarsLevelSchema.safeParse({
        kind: "hard",
        level: 3,
        label: "Продвинутый (автономное мастерство)",
        indicator: "Автономно решает сложные сквозные задачи.",
      }).success
    ).toBe(true);

    expect(
      BarsLevelSchema.safeParse({
        kind: "soft",
        level: 3,
        impactScope: "Кросс-функциональные рабочие группы",
        indicator: "Фасилитирует межфункциональные рабочие группы.",
      }).success
    ).toBe(true);

    expect(
      BarsLevelSchema.safeParse({
        kind: "soft",
        level: 2,
        indicator: "Missing impactScope",
      }).success
    ).toBe(false);
  });

  it("rejects invalid ISO dates and empty competencyIds in ArtifactSchema", () => {
    for (const invalidDate of ["2026-02-30", "2026-13-01", "11.12.2026", "2026/12/11"]) {
      expect(
        ArtifactSchema.safeParse({
          id: "art-1",
          title: "SQL отчет",
          type: "SQL",
          date: invalidDate,
          competencyIds: ["it_vibecoding"],
        }).success
      ).toBe(false);
    }

    expect(
      ArtifactSchema.safeParse({
        id: "art-2",
        title: "SQL отчет",
        type: "SQL",
        date: "2026-10-01",
        competencyIds: [],
      }).success
    ).toBe(false);
  });

  it("rejects incomplete competency score maps in EmployeeSchema", () => {
    const sample = MATRIX_DATASET.employees?.[0];
    if (!sample) {
      expect(sample).toBeDefined();
      return;
    }

    const { it_vibecoding: _omitted, ...incompleteScores } = sample.scores;
    const parsed = EmployeeSchema.safeParse({
      ...sample,
      scores: incompleteScores,
    });
    expect(parsed.success).toBe(false);
  });

  it("rejects duplicate employee IDs and invalid filter or export payloads", () => {
    const cloned = structuredClone(MATRIX_DATASET);
    if (!cloned.employees || cloned.employees.length < 2) {
      expect(cloned.employees?.length).toBe(10);
      return;
    }
    cloned.employees[1]!.id = cloned.employees[0]!.id;
    expect(MatrixDatasetSchema.safeParse(cloned).success).toBe(false);

    expect(
      MatrixFilterStateSchema.safeParse({
        roleMode: "manager",
        viewerEmployeeId: "e05",
        search: "",
        grade: "all",
        categoryId: "all",
        competencyId: "all",
        criticality: "all",
        gapFilter: "all",
        activeTrigger: "none",
        excludedEmployeeIds: [],
      }).success
    ).toBe(true);

    expect(
      JsonExportSchema.safeParse({
        syntheticData: false,
        syntheticNotice: "test",
        title: "test",
        asOfDate: "2026-12-11",
        roleMode: "employee",
      }).success
    ).toBe(false);
  });

  it("rejects non-monotonic targets, future dates, duplicate artifact IDs, and invalid core/spec counts", () => {
    // Non-monotonic targets (Middle > Senior)
    const badTargets = structuredClone(MATRIX_DATASET);
    badTargets.competencies[0]!.targets = { Middle: 3, Senior: 2, Lead: 3 };
    expect(MatrixDatasetSchema.safeParse(badTargets).success).toBe(false);

    // Non-monotonic targets (Senior > Lead)
    const badTargetsLead = structuredClone(MATRIX_DATASET);
    badTargetsLead.competencies[0]!.targets = { Middle: 2, Senior: 4, Lead: 3 };
    expect(MatrixDatasetSchema.safeParse(badTargetsLead).success).toBe(false);

    // employee.lastCalibrationDate > asOfDate
    const futureCal = structuredClone(MATRIX_DATASET);
    futureCal.employees[0]!.lastCalibrationDate = "2026-12-12";
    expect(MatrixDatasetSchema.safeParse(futureCal).success).toBe(false);

    // artifact.date > asOfDate
    const futureArt = structuredClone(MATRIX_DATASET);
    futureArt.employees[0]!.artifacts[0]!.date = "2026-12-15";
    expect(MatrixDatasetSchema.safeParse(futureArt).success).toBe(false);

    // Duplicate artifact ID across employees
    const dupArt = structuredClone(MATRIX_DATASET);
    dupArt.employees[1]!.artifacts[0]!.id = dupArt.employees[0]!.artifacts[0]!.id;
    expect(MatrixDatasetSchema.safeParse(dupArt).success).toBe(false);

    // Invalid core/specialization ratio (9 core / 3 specialization)
    const badRatio = structuredClone(MATRIX_DATASET);
    badRatio.competencies[0]!.criticality = "specialization";
    expect(MatrixDatasetSchema.safeParse(badRatio).success).toBe(false);

    // Invalid barsIndicators tuple length
    const badBars = structuredClone(MATRIX_DATASET) as Record<string, unknown>;
    const comps = badBars.competencies as Array<Record<string, unknown>>;
    comps[0]!.barsIndicators = ["0", "1", "2", "3"];
    expect(MatrixDatasetSchema.safeParse(badBars).success).toBe(false);
  });
});

describe("dataset.ts MATRIX_DATASET invariants", () => {
  it("parses cleanly with MatrixDatasetSchema and satisfies SPEC.md metadata", () => {
    const parsed = MatrixDatasetSchema.safeParse(MATRIX_DATASET);
    expect(parsed.success).toBe(true);

    expect(MATRIX_DATASET.asOfDate).toBe("2026-12-11");
    expect(MATRIX_DATASET.title).toBe("Матрица компетенций команды процессного анализа");
    expect(MATRIX_DATASET.syntheticNotice).toBe(
      "Синтетические данные - 10 аналитиков, ПДн не используются"
    );
    expect(MATRIX_DATASET.categories).toHaveLength(3);
    expect(MATRIX_DATASET.competencies).toHaveLength(12);
    expect(MATRIX_DATASET.employees).toHaveLength(10);
    expect(MATRIX_DATASET.barsScales.hard).toHaveLength(5);
    expect(MATRIX_DATASET.barsScales.soft).toHaveLength(5);
    for (const comp of MATRIX_DATASET.competencies) {
      expect(comp.barsIndicators).toHaveLength(5);
      expect(comp.shortName.length).toBeGreaterThanOrEqual(1);
      expect(comp.shortName.length).toBeLessThanOrEqual(26);
    }
  });

  it("contains neutral metadata, no PII contacts/URLs, and no Unicode en/em dashes", () => {
    const serialized = JSON.stringify(MATRIX_DATASET);
    expect(serialized).not.toMatch(/[\u2013\u2014]/);
    expect(serialized).not.toMatch(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i);
    expect(serialized).not.toMatch(/https?:\/\//i);
    expect(serialized).not.toMatch(/\+\d{1,3}[\s-]?\(?\d{3}\)?[\s-]?\d{3}/);
    expect(MATRIX_DATASET.title).toBe("Матрица компетенций команды процессного анализа");
    expect(MATRIX_DATASET.syntheticNotice).toBe(
      "Синтетические данные - 10 аналитиков, ПДн не используются"
    );
  });

  it("matches exact SPEC.md 4.1 employee grades, calibration dates, scores, and 2-3 artifacts", () => {
    const byId = new Map(MATRIX_DATASET.employees.map((e) => [e.id, e]));
    expect(byId.get("e01")?.grade).toBe("Lead");
    expect(byId.get("e01")?.lastCalibrationDate).toBe("2026-09-15");
    expect(byId.get("e02")?.scores.fw_bpmn).toBe(4);
    expect(byId.get("e03")?.scores.it_rpa_ai).toBe(3);
    expect(byId.get("e03")?.focusArea.toLowerCase()).toContain("dlp");
    expect(byId.get("e04")?.lastCalibrationDate).toBe("2026-04-10");
    expect(byId.get("e04")?.scores.fw_six_sigma).toBe(4);
    expect(byId.get("e05")?.scores.it_vibecoding).toBe(1);
    expect(byId.get("e06")?.lastCalibrationDate).toBe("2026-05-05");
    expect(byId.get("e06")?.scores.soft_facilitation).toBe(1);
    expect(byId.get("e07")?.grade).toBe("Middle");
    expect(byId.get("e10")?.scores.it_vibecoding).toBe(0);
    expect(byId.get("e10")?.scores.soft_adaptability).toBe(2);

    for (const employee of MATRIX_DATASET.employees) {
      expect(employee.artifacts.length).toBeGreaterThanOrEqual(2);
      expect(employee.artifacts.length).toBeLessThanOrEqual(3);
    }

    const e02HasMetricsArtifact = byId
      .get("e02")
      ?.artifacts.some((a) => a.competencyIds.includes("fw_metrics") && a.title.includes("SQL"));
    expect(e02HasMetricsArtifact).toBe(true);

    const vibeComp = MATRIX_DATASET.competencies.find((c) => c.id === "it_vibecoding");
    const metricsComp = MATRIX_DATASET.competencies.find((c) => c.id === "fw_metrics");
    const adaptComp = MATRIX_DATASET.competencies.find((c) => c.id === "soft_adaptability");
    expect(vibeComp?.verifiableArtifacts).not.toContain("SQL");
    expect(vibeComp?.barsIndicators.join(" ")).not.toContain("SQL");
    expect(metricsComp?.verifiableArtifacts).toContain("SQL");
    expect(metricsComp?.verifiableArtifacts.toLowerCase()).toContain("балансирующ");
    expect(metricsComp?.verifiableArtifacts.toLowerCase()).toContain("удовлетворенност");
    expect(adaptComp?.verifiableArtifacts).not.toContain("ИПР");
    expect(adaptComp?.barsIndicators.join(" ").toLowerCase()).not.toContain("кросс-ревью");
  });
});
