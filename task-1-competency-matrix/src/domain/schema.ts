import { z } from "zod";

export const COMPETENCY_IDS = [
  "it_jira_confluence",
  "it_vibecoding",
  "it_llm_security",
  "it_rpa_ai",
  "fw_bpmn",
  "fw_improvement",
  "fw_metrics",
  "fw_six_sigma",
  "soft_systems",
  "soft_facilitation",
  "soft_communication",
  "soft_adaptability",
] as const;

export const CATEGORY_IDS = ["it_systems", "frameworks", "soft_skills"] as const;

export const GradeSchema = z.enum(["Middle", "Senior", "Lead"]);
export const CategoryIdSchema = z.enum(CATEGORY_IDS);
export const CriticalitySchema = z.enum(["core", "specialization"]);
export const ScoreSchema = z.number().int().min(0).max(4);
export const TargetScoreSchema = z.number().int().min(1).max(4);
export const TtlMonthsSchema = z.union([z.literal(6), z.literal(12)]);
export const CompetencyIdSchema = z.enum(COMPETENCY_IDS);
export const RoleModeSchema = z.enum(["manager", "employee"]);
export const TriggerFilterSchema = z.enum([
  "none",
  "bus_factor",
  "critical_core_gap",
  "systemic_failure",
  "potential_calibration",
]);
export const GapFilterSchema = z.enum(["all", "with_gap", "critical_gap"]);

export const IsoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format")
  .refine((value) => {
    const parts = value.split("-");
    const year = Number(parts[0]);
    const month = Number(parts[1]);
    const day = Number(parts[2]);
    const utc = new Date(Date.UTC(year, month - 1, day));
    return (
      utc.getUTCFullYear() === year &&
      utc.getUTCMonth() + 1 === month &&
      utc.getUTCDate() === day
    );
  }, "Invalid calendar date");

export const HardBarsLevelSchema = z.object({
  kind: z.literal("hard"),
  level: ScoreSchema,
  label: z.string().min(1),
  indicator: z.string().min(1),
});

export const SoftBarsLevelSchema = z.object({
  kind: z.literal("soft"),
  level: ScoreSchema,
  impactScope: z.string().min(1),
  indicator: z.string().min(1),
});

export const BarsLevelSchema = z.discriminatedUnion("kind", [
  HardBarsLevelSchema,
  SoftBarsLevelSchema,
]);

export const CategorySchema = z.object({
  id: CategoryIdSchema,
  name: z.string().min(1),
  barsKind: z.enum(["hard", "soft"]),
});

export const CompetencyTargetsSchema = z.object({
  Middle: TargetScoreSchema,
  Senior: TargetScoreSchema,
  Lead: TargetScoreSchema,
});

export const CompetencySchema = z.object({
  id: CompetencyIdSchema,
  categoryId: CategoryIdSchema,
  name: z.string().min(1),
  shortName: z.string().min(1).max(26),
  criticality: CriticalitySchema,
  ttlMonths: TtlMonthsSchema,
  targets: CompetencyTargetsSchema,
  vacancyTraceability: z.string().min(1),
  verifiableArtifacts: z.string().min(1),
  barsIndicators: z.tuple([
    z.string().min(1),
    z.string().min(1),
    z.string().min(1),
    z.string().min(1),
    z.string().min(1),
  ]),
});

export const ArtifactSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  type: z.string().min(1),
  date: IsoDateSchema,
  competencyIds: z.array(CompetencyIdSchema).min(1),
});

export const EmployeeScoresSchema = z.strictObject({
  it_jira_confluence: ScoreSchema,
  it_vibecoding: ScoreSchema,
  it_llm_security: ScoreSchema,
  it_rpa_ai: ScoreSchema,
  fw_bpmn: ScoreSchema,
  fw_improvement: ScoreSchema,
  fw_metrics: ScoreSchema,
  fw_six_sigma: ScoreSchema,
  soft_systems: ScoreSchema,
  soft_facilitation: ScoreSchema,
  soft_communication: ScoreSchema,
  soft_adaptability: ScoreSchema,
});

export const EmployeeSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  grade: GradeSchema,
  tenureYears: z.number().min(0),
  focusArea: z.string().min(1),
  lastCalibrationDate: IsoDateSchema,
  scores: EmployeeScoresSchema,
  artifacts: z.array(ArtifactSchema).min(1),
});

export const MatrixDatasetSchema = z
  .object({
    title: z.string().min(1),
    syntheticNotice: z.string().min(1),
    asOfDate: IsoDateSchema,
    categories: z.array(CategorySchema).length(3),
    barsScales: z.object({
      hard: z.array(HardBarsLevelSchema).length(5),
      soft: z.array(SoftBarsLevelSchema).length(5),
    }),
    competencies: z.array(CompetencySchema).length(12),
    employees: z.array(EmployeeSchema).length(10),
  })
  .superRefine((dataset, ctx) => {
    const categoryIds = new Set(dataset.categories.map((c) => c.id));
    if (categoryIds.size !== CATEGORY_IDS.length) {
      ctx.addIssue({
        code: "custom",
        path: ["categories"],
        message: "Categories must contain all 3 unique category IDs",
      });
    }

    const compIds = new Set(dataset.competencies.map((c) => c.id));
    if (compIds.size !== COMPETENCY_IDS.length) {
      ctx.addIssue({
        code: "custom",
        path: ["competencies"],
        message: "Competencies must contain all 12 unique competency IDs",
      });
    }

    for (const [compIdx, comp] of dataset.competencies.entries()) {
      if (
        comp.targets.Middle > comp.targets.Senior ||
        comp.targets.Senior > comp.targets.Lead
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["competencies", compIdx, "targets"],
          message: `Non-monotonic grade targets for competency ${comp.id}: expected Middle <= Senior <= Lead`,
        });
      }
    }

    const coreCount = dataset.competencies.filter(
      (c) => c.criticality === "core"
    ).length;
    const specCount = dataset.competencies.filter(
      (c) => c.criticality === "specialization"
    ).length;
    if (coreCount !== 10 || specCount !== 2) {
      ctx.addIssue({
        code: "custom",
        path: ["competencies"],
        message: "Matrix must have 10 core and 2 specialization competencies",
      });
    }

    const employeeIds = new Set<string>();
    const artifactIds = new Set<string>();
    for (const [empIdx, emp] of dataset.employees.entries()) {
      if (employeeIds.has(emp.id)) {
        ctx.addIssue({
          code: "custom",
          path: ["employees", empIdx, "id"],
          message: `Duplicate employee ID: ${emp.id}`,
        });
      }
      employeeIds.add(emp.id);

      if (emp.lastCalibrationDate > dataset.asOfDate) {
        ctx.addIssue({
          code: "custom",
          path: ["employees", empIdx, "lastCalibrationDate"],
          message: `Employee ${emp.id} lastCalibrationDate (${emp.lastCalibrationDate}) cannot exceed asOfDate (${dataset.asOfDate})`,
        });
      }

      for (const [artIdx, art] of emp.artifacts.entries()) {
        if (artifactIds.has(art.id)) {
          ctx.addIssue({
            code: "custom",
            path: ["employees", empIdx, "artifacts", artIdx, "id"],
            message: `Duplicate artifact ID: ${art.id}`,
          });
        }
        artifactIds.add(art.id);

        if (art.date > dataset.asOfDate) {
          ctx.addIssue({
            code: "custom",
            path: ["employees", empIdx, "artifacts", artIdx, "date"],
            message: `Artifact ${art.id} date (${art.date}) cannot exceed asOfDate (${dataset.asOfDate})`,
          });
        }
      }
    }

    const hardLevels = new Set(dataset.barsScales.hard.map((b) => b.level));
    const softLevels = new Set(dataset.barsScales.soft.map((b) => b.level));
    if (hardLevels.size !== 5 || softLevels.size !== 5) {
      ctx.addIssue({
        code: "custom",
        path: ["barsScales"],
        message: "Hard and soft BARS scales must each cover unique levels 0..4",
      });
    }
  });

export const MatrixFilterStateSchema = z.object({
  roleMode: RoleModeSchema,
  viewerEmployeeId: z.string().min(1),
  search: z.string(),
  grade: z.union([z.literal("all"), GradeSchema]),
  categoryId: z.union([z.literal("all"), CategoryIdSchema]),
  competencyId: z.union([z.literal("all"), CompetencyIdSchema]),
  criticality: z.union([z.literal("all"), CriticalitySchema]),
  gapFilter: GapFilterSchema,
  activeTrigger: TriggerFilterSchema,
  excludedEmployeeIds: z.array(z.string().min(1)),
});

const BusFactorStatusSchema = z.enum(["ok", "high", "critical", "no_active"]);

export const PotentialCalibrationStatusSchema = z.enum([
  "not_ready",
  "blocked_stale",
  "calibration_candidate",
]);

export const ExportPotentialStatusSchema = z.enum([
  "not_ready",
  "blocked_stale",
  "calibration_candidate",
  "excluded",
]);

const PotentialSignalSummarySchema = z.object({
  status: ExportPotentialStatusSchema,
  eligible: z.boolean(),
  nextGrade: z.enum(["Senior", "Lead"]).nullable(),
  aiCalibrationStale: z.boolean(),
  standardCalibrationStale: z.boolean(),
});

const ManagerJsonExportSchema = z.object({
  syntheticData: z.literal(true),
  syntheticNotice: z.string().min(1),
  cbDisclaimer: z.string().min(1),
  title: z.string().min(1),
  asOfDate: IsoDateSchema,
  roleMode: z.literal("manager"),
  appliedFilters: MatrixFilterStateSchema,
  activeEmployeeCount: z.number().int().min(0).max(10),
  excludedEmployeeIds: z.array(z.string().min(1)),
  staleAiCalibrationEmployeeIds: z.array(z.string().min(1)),
  staleStandardCalibrationEmployeeIds: z.array(z.string().min(1)),
  competencySummaries: z.array(
    z.object({
      competencyId: CompetencyIdSchema,
      competencyName: z.string().min(1),
      criticality: CriticalitySchema,
      carriersCount: z.number().int().min(0).max(10),
      staleCarrierEmployeeIds: z.array(z.string().min(1)),
      underTargetCount: z.number().int().min(0).max(10),
      busFactorStatus: BusFactorStatusSchema,
    })
  ),
  triggers: z.object({
    busFactor: z.array(
      z.object({
        competencyId: CompetencyIdSchema,
        carriersCount: z.number().int().min(0).max(1),
        severity: z.enum(["high", "critical"]),
      })
    ),
    criticalCoreGaps: z.array(
      z.object({
        employeeId: z.string().min(1),
        competencyId: CompetencyIdSchema,
        score: ScoreSchema,
        target: TargetScoreSchema,
        gap: z.number().int().min(2).max(4),
      })
    ),
    systemicFailures: z.array(
      z.object({
        competencyId: CompetencyIdSchema,
        underTargetCount: z.number().int().min(2),
        activeCount: z.number().int().min(3),
      })
    ),
    potentialCalibrations: z.array(
      z.object({
        employeeId: z.string().min(1),
        currentGrade: z.enum(["Middle", "Senior"]),
        nextGrade: z.enum(["Senior", "Lead"]),
        aiCalibrationStale: z.boolean(),
        standardCalibrationStale: z.boolean(),
      })
    ),
    blockedStaleCalibrations: z.array(
      z.object({
        employeeId: z.string().min(1),
        currentGrade: z.enum(["Middle", "Senior"]),
        nextGrade: z.enum(["Senior", "Lead"]),
        aiCalibrationStale: z.boolean(),
        standardCalibrationStale: z.boolean(),
      })
    ),
  }),
  employees: z.array(
    z.object({
      id: z.string().min(1),
      name: z.string().min(1),
      grade: GradeSchema,
      tenureYears: z.number().min(0),
      focusArea: z.string().min(1),
      lastCalibrationDate: IsoDateSchema,
      excluded: z.boolean(),
      aiCalibrationStale: z.boolean(),
      standardCalibrationStale: z.boolean(),
      coreClosedCount: z.number().int().min(0).max(10),
      coreTotalCount: z.number().int().min(1).max(12),
      potentialCalibration: PotentialSignalSummarySchema,
      scores: EmployeeScoresSchema,
      gaps: EmployeeScoresSchema,
      artifacts: z.array(ArtifactSchema),
    })
  ),
});

const EmployeeJsonExportSchema = z.object({
  syntheticData: z.literal(true),
  syntheticNotice: z.string().min(1),
  title: z.string().min(1),
  asOfDate: IsoDateSchema,
  roleMode: z.literal("employee"),
  viewerEmployeeId: z.string().min(1),
  viewerProfile: z.object({
    id: z.string().min(1),
    name: z.string().min(1),
    grade: GradeSchema,
    tenureYears: z.number().min(0),
    focusArea: z.string().min(1),
    lastCalibrationDate: IsoDateSchema,
    aiCalibrationStale: z.boolean(),
    standardCalibrationStale: z.boolean(),
    coreClosedCount: z.number().int().min(0).max(10),
    coreTotalCount: z.number().int().min(1).max(12),
    scores: EmployeeScoresSchema,
    gaps: EmployeeScoresSchema,
    artifacts: z.array(ArtifactSchema),
    peerExperts: z.array(
      z.object({
        competencyId: CompetencyIdSchema,
        competencyName: z.string().min(1),
        gap: z.number().int().min(1).max(4),
        experts: z.array(
          z.object({
            id: z.string().min(1),
            name: z.string().min(1),
          })
        ),
      })
    ),
  }),
  teamSummary: z.array(
    z.object({
      competencyId: CompetencyIdSchema,
      competencyName: z.string().min(1),
      criticality: CriticalitySchema,
      isTeamFocus: z.boolean(),
    })
  ),
});

export const JsonExportSchema = z.discriminatedUnion("roleMode", [
  ManagerJsonExportSchema,
  EmployeeJsonExportSchema,
]);

export type Grade = z.infer<typeof GradeSchema>;
export type CategoryId = z.infer<typeof CategoryIdSchema>;
export type Criticality = z.infer<typeof CriticalitySchema>;
export type Score = z.infer<typeof ScoreSchema>;
export type TargetScore = z.infer<typeof TargetScoreSchema>;
export type TtlMonths = z.infer<typeof TtlMonthsSchema>;
export type CompetencyId = z.infer<typeof CompetencyIdSchema>;
export type PotentialCalibrationStatus = z.infer<typeof PotentialCalibrationStatusSchema>;
export type ExportPotentialStatus = z.infer<typeof ExportPotentialStatusSchema>;
export type RoleMode = z.infer<typeof RoleModeSchema>;
export type TriggerFilter = z.infer<typeof TriggerFilterSchema>;
export type GapFilter = z.infer<typeof GapFilterSchema>;
export type HardBarsLevel = z.infer<typeof HardBarsLevelSchema>;
export type SoftBarsLevel = z.infer<typeof SoftBarsLevelSchema>;
export type BarsLevel = z.infer<typeof BarsLevelSchema>;
export type Category = z.infer<typeof CategorySchema>;
export type Competency = z.infer<typeof CompetencySchema>;
export type Artifact = z.infer<typeof ArtifactSchema>;
export type EmployeeScores = z.infer<typeof EmployeeScoresSchema>;
export type Employee = z.infer<typeof EmployeeSchema>;
export type MatrixDataset = z.infer<typeof MatrixDatasetSchema>;
export type MatrixFilterState = z.infer<typeof MatrixFilterStateSchema>;
export type JsonExport = z.infer<typeof JsonExportSchema>;
