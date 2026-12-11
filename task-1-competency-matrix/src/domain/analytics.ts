import type {
  Competency,
  CompetencyId,
  Criticality,
  Employee,
  Grade,
  MatrixDataset,
  MatrixFilterState,
  PotentialCalibrationStatus,
  Score,
  TargetScore,
  TtlMonths,
} from "./schema";

const MS_PER_UTC_DAY = 86_400_000;
const TTL_DAYS_6M = 180;
const TTL_DAYS_12M = 365;

export type BusFactorStatus = "ok" | "high" | "critical" | "no_active";

export interface PeerExpert {
  id: string;
  name: string;
  score: 3 | 4;
}

export interface CompetencyEvaluationStat {
  competencyId: CompetencyId;
  competencyName: string;
  criticality: Criticality;
  carriersCount: number;
  carrierEmployeeIds: string[];
  staleCarrierEmployeeIds: string[];
  underTargetEmployeeIds: string[];
  criticalGapEmployeeIds: string[];
  busFactorStatus: BusFactorStatus;
}

export interface PotentialCalibrationTriggerItem {
  employeeId: string;
  employeeName: string;
  currentGrade: "Middle" | "Senior";
  nextGrade: "Senior" | "Lead";
  coreClosedCount: number;
  exceededCoreCompetencyIds: CompetencyId[];
  aiCalibrationStale: boolean;
  standardCalibrationStale: boolean;
}

export interface MatrixEvaluation {
  asOfDate: string;
  activeEmployeeIds: string[];
  excludedEmployeeIds: string[];
  activeCount: number;
  staleAiCalibrationEmployeeIds: string[];
  staleStandardCalibrationEmployeeIds: string[];
  competencyStats: Record<CompetencyId, CompetencyEvaluationStat>;
  triggers: {
    busFactor: {
      status: BusFactorStatus;
      items: Array<{
        competencyId: CompetencyId;
        competencyName: string;
        criticality: Criticality;
        carriersCount: number;
        severity: "high" | "critical";
      }>;
    };
    criticalCoreGap: {
      count: number;
      affectedEmployeeIds: string[];
      items: Array<{
        employeeId: string;
        employeeName: string;
        competencyId: CompetencyId;
        competencyName: string;
        score: Score;
        target: TargetScore;
        gap: number;
      }>;
    };
    systemicFailure: {
      applicable: boolean;
      threshold: number | null;
      items: Array<{
        competencyId: CompetencyId;
        competencyName: string;
        underTargetCount: number;
        activeCount: number;
        threshold: number;
      }>;
    };
    potentialCalibration: {
      items: PotentialCalibrationTriggerItem[];
      blockedStaleItems: PotentialCalibrationTriggerItem[];
    };
  };
}

export interface PotentialCalibrationEvaluation {
  status: PotentialCalibrationStatus;
  eligible: boolean;
  nextGrade: "Senior" | "Lead" | null;
  coreClosedCount: number;
  coreTotalCount: number;
  exceededCoreCompetencyIds: CompetencyId[];
  aiCalibrationStale: boolean;
  standardCalibrationStale: boolean;
}

export interface EmployeeDetail {
  employee: Employee;
  excluded: boolean;
  coreClosedCount: number;
  coreTotalCount: number;
  aiCalibrationStale: boolean;
  standardCalibrationStale: boolean;
  potentialCalibration: PotentialCalibrationEvaluation;
  competencyRows: Array<{
    competencyId: CompetencyId;
    competencyName: string;
    categoryId: Competency["categoryId"];
    criticality: Criticality;
    ttlMonths: TtlMonths;
    score: Score;
    target: TargetScore;
    gap: number;
    isStale: boolean;
    peerExperts: PeerExpert[];
  }>;
  artifacts: Employee["artifacts"];
}

export type EmployeeViewerDetail = Omit<EmployeeDetail, "potentialCalibration">;

export interface WhatIfDiff {
  excludedEmployeeIds: string[];
  activeCount: number;
  newBusFactorCompetencyIds: CompetencyId[];
  droppedToZeroCompetencyIds: CompetencyId[];
  newSystemicFailureCompetencyIds: CompetencyId[];
  resolvedSystemicFailureCompetencyIds: CompetencyId[];
  changedCompetencyIds: CompetencyId[];
}

export type RbacView =
  | {
      roleMode: "manager";
      canToggleExclude: true;
      effectiveExcludedIds: string[];
      evaluation: MatrixEvaluation;
      visibleEmployees: Employee[];
      visibleCompetencies: Competency[];
    }
  | {
      roleMode: "employee";
      canToggleExclude: false;
      effectiveExcludedIds: [];
      viewerEmployee: Employee;
      visibleEmployees: [Employee];
      visibleCompetencies: Competency[];
      viewerDetail: EmployeeViewerDetail;
      personalSummary: {
        coreClosedCount: number;
        coreTotalCount: number;
        criticalGapCount: number;
        aiCalibrationStale: boolean;
        standardCalibrationStale: boolean;
        teamFocusCount: number;
      };
      teamSummary: Array<{
        competencyId: CompetencyId;
        competencyName: string;
        criticality: Criticality;
        isTeamFocus: boolean;
      }>;
    };

/** Creates default manager filter state for matrix initialization and reset. */
export function createDefaultFilterState(
  viewerEmployeeId = "e05"
): MatrixFilterState {
  return {
    roleMode: "manager",
    viewerEmployeeId,
    search: "",
    grade: "all",
    categoryId: "all",
    competencyId: "all",
    criticality: "all",
    gapFilter: "all",
    activeTrigger: "none",
    excludedEmployeeIds: [],
  };
}

function parseUtcDateMs(isoDate: string): number {
  const parts = isoDate.split("-");
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  return Date.UTC(year, month - 1, day);
}

/** Calculates exact whole UTC day difference between asOfDate and pastDate. */
export function diffInUtcDays(asOfDate: string, pastDate: string): number {
  return Math.floor(
    (parseUtcDateMs(asOfDate) - parseUtcDateMs(pastDate)) / MS_PER_UTC_DAY
  );
}

export function getTargetLevel(
  competency: Competency,
  grade: Grade
): TargetScore {
  return competency.targets[grade];
}

export function calculateGap(score: Score, target: TargetScore): number {
  return Math.max(0, target - score);
}

/** Checks whether calibration date exceeded competency TTL (>180d for 6m, >365d for 12m). */
export function isCalibrationStale(
  asOfDate: string,
  lastCalibrationDate: string,
  ttlMonths: TtlMonths
): boolean {
  const limitDays = ttlMonths === 6 ? TTL_DAYS_6M : TTL_DAYS_12M;
  return diffInUtcDays(asOfDate, lastCalibrationDate) > limitDays;
}

function evaluatePotentialForEmployee(
  employee: Employee,
  competencies: readonly Competency[],
  asOfDate: string
): PotentialCalibrationEvaluation {
  const coreCompetencies = competencies.filter((c) => c.criticality === "core");
  const coreTotalCount = coreCompetencies.length;
  const coreClosedCount = coreCompetencies.filter(
    (c) => calculateGap(employee.scores[c.id], getTargetLevel(c, employee.grade)) === 0
  ).length;
  const aiCalibrationStale = isCalibrationStale(
    asOfDate,
    employee.lastCalibrationDate,
    6
  );
  const standardCalibrationStale = isCalibrationStale(
    asOfDate,
    employee.lastCalibrationDate,
    12
  );

  if (employee.grade === "Lead") {
    return {
      status: "not_ready",
      eligible: false,
      nextGrade: null,
      coreClosedCount,
      coreTotalCount,
      exceededCoreCompetencyIds: [],
      aiCalibrationStale,
      standardCalibrationStale,
    };
  }

  const nextGrade: "Senior" | "Lead" =
    employee.grade === "Middle" ? "Senior" : "Lead";
  const requiredExceededCount = employee.grade === "Middle" ? 5 : 3;

  const exceededCoreCompetencyIds = coreCompetencies
    .filter((c) => {
      const currentTarget = getTargetLevel(c, employee.grade);
      const nextTarget = getTargetLevel(c, nextGrade);
      return (
        nextTarget > currentTarget && employee.scores[c.id] >= nextTarget
      );
    })
    .map((c) => c.id);

  const meetsScoreThreshold =
    coreClosedCount === coreTotalCount &&
    exceededCoreCompetencyIds.length >= requiredExceededCount;

  if (!meetsScoreThreshold) {
    return {
      status: "not_ready",
      eligible: false,
      nextGrade: null,
      coreClosedCount,
      coreTotalCount,
      exceededCoreCompetencyIds,
      aiCalibrationStale,
      standardCalibrationStale,
    };
  }

  if (aiCalibrationStale || standardCalibrationStale) {
    return {
      status: "blocked_stale",
      eligible: false,
      nextGrade,
      coreClosedCount,
      coreTotalCount,
      exceededCoreCompetencyIds,
      aiCalibrationStale,
      standardCalibrationStale,
    };
  }

  return {
    status: "calibration_candidate",
    eligible: true,
    nextGrade,
    coreClosedCount,
    coreTotalCount,
    exceededCoreCompetencyIds,
    aiCalibrationStale,
    standardCalibrationStale,
  };
}

function resolveBusFactorStatus(
  activeCount: number,
  carriersCount: number
): BusFactorStatus {
  if (activeCount === 0) return "no_active";
  if (carriersCount === 0) return "critical";
  if (carriersCount === 1) return "high";
  return "ok";
}

/** Evaluates all team KPIs, Bus Factor, critical core gaps, systemic failures, and calibration signals. */
export function evaluateMatrix(
  dataset: MatrixDataset,
  excludedEmployeeIds: readonly string[] = []
): MatrixEvaluation {
  const excludedSet = new Set(excludedEmployeeIds);
  const activeEmployees = dataset.employees.filter(
    (e) => !excludedSet.has(e.id)
  );
  const activeCount = activeEmployees.length;

  const competencyStatsEntries = dataset.competencies.map((comp) => {
    const carrierEmployeeIds: string[] = [];
    const staleCarrierEmployeeIds: string[] = [];
    const underTargetEmployeeIds: string[] = [];
    const criticalGapEmployeeIds: string[] = [];

    for (const emp of activeEmployees) {
      const score = emp.scores[comp.id];
      const gap = calculateGap(score, getTargetLevel(comp, emp.grade));
      if (score >= 3) {
        carrierEmployeeIds.push(emp.id);
        if (
          isCalibrationStale(
            dataset.asOfDate,
            emp.lastCalibrationDate,
            comp.ttlMonths
          )
        ) {
          staleCarrierEmployeeIds.push(emp.id);
        }
      }
      if (gap >= 1) {
        underTargetEmployeeIds.push(emp.id);
      }
      if (gap >= 2) {
        criticalGapEmployeeIds.push(emp.id);
      }
    }

    const carriersCount = carrierEmployeeIds.length;
    const stat: CompetencyEvaluationStat = {
      competencyId: comp.id,
      competencyName: comp.name,
      criticality: comp.criticality,
      carriersCount,
      carrierEmployeeIds,
      staleCarrierEmployeeIds,
      underTargetEmployeeIds,
      criticalGapEmployeeIds,
      busFactorStatus: resolveBusFactorStatus(activeCount, carriersCount),
    };
    return [comp.id, stat] as const;
  });

  const competencyStats = Object.fromEntries(competencyStatsEntries) as Record<
    CompetencyId,
    CompetencyEvaluationStat
  >;

  const busFactorItems =
    activeCount === 0
      ? []
      : dataset.competencies
          .map((c) => competencyStats[c.id])
          .filter((stat) => stat.carriersCount <= 1)
          .map((stat) => ({
            competencyId: stat.competencyId,
            competencyName: stat.competencyName,
            criticality: stat.criticality,
            carriersCount: stat.carriersCount,
            severity: (stat.carriersCount === 0 ? "critical" : "high") as
              | "high"
              | "critical",
          }));

  const busFactorStatus: BusFactorStatus =
    activeCount === 0
      ? "no_active"
      : busFactorItems.some((i) => i.severity === "critical")
        ? "critical"
        : busFactorItems.length > 0
          ? "high"
          : "ok";

  const criticalCoreItems: MatrixEvaluation["triggers"]["criticalCoreGap"]["items"] =
    [];
  const criticalAffectedSet = new Set<string>();
  for (const emp of activeEmployees) {
    for (const comp of dataset.competencies) {
      if (comp.criticality !== "core") continue;
      const score = emp.scores[comp.id];
      const target = getTargetLevel(comp, emp.grade);
      const gap = calculateGap(score, target);
      if (gap >= 2) {
        criticalAffectedSet.add(emp.id);
        criticalCoreItems.push({
          employeeId: emp.id,
          employeeName: emp.name,
          competencyId: comp.id,
          competencyName: comp.name,
          score,
          target,
          gap,
        });
      }
    }
  }

  const systemicApplicable = activeCount >= 3;
  const systemicThreshold = systemicApplicable
    ? Math.ceil(activeCount / 2)
    : null;
  const systemicItems =
    systemicApplicable && systemicThreshold !== null
      ? dataset.competencies
          .filter((c) => c.criticality === "core")
          .map((c) => {
            const stat = competencyStats[c.id];
            return {
              competencyId: c.id,
              competencyName: c.name,
              underTargetCount: stat.underTargetEmployeeIds.length,
              activeCount,
              threshold: systemicThreshold,
            };
          })
          .filter((item) => item.underTargetCount >= systemicThreshold)
      : [];

  const potentialItems: PotentialCalibrationTriggerItem[] = [];
  const blockedStaleItems: PotentialCalibrationTriggerItem[] = [];
  for (const emp of activeEmployees) {
    if (emp.grade === "Lead") continue;
    const pot = evaluatePotentialForEmployee(
      emp,
      dataset.competencies,
      dataset.asOfDate
    );
    if (pot.status === "calibration_candidate" && pot.nextGrade) {
      potentialItems.push({
        employeeId: emp.id,
        employeeName: emp.name,
        currentGrade: emp.grade,
        nextGrade: pot.nextGrade,
        coreClosedCount: pot.coreClosedCount,
        exceededCoreCompetencyIds: pot.exceededCoreCompetencyIds,
        aiCalibrationStale: pot.aiCalibrationStale,
        standardCalibrationStale: pot.standardCalibrationStale,
      });
    } else if (pot.status === "blocked_stale" && pot.nextGrade) {
      blockedStaleItems.push({
        employeeId: emp.id,
        employeeName: emp.name,
        currentGrade: emp.grade,
        nextGrade: pot.nextGrade,
        coreClosedCount: pot.coreClosedCount,
        exceededCoreCompetencyIds: pot.exceededCoreCompetencyIds,
        aiCalibrationStale: pot.aiCalibrationStale,
        standardCalibrationStale: pot.standardCalibrationStale,
      });
    }
  }

  const staleAiCalibrationEmployeeIds = activeEmployees
    .filter((e) =>
      isCalibrationStale(dataset.asOfDate, e.lastCalibrationDate, 6)
    )
    .map((e) => e.id);

  const staleStandardCalibrationEmployeeIds = activeEmployees
    .filter((e) =>
      isCalibrationStale(dataset.asOfDate, e.lastCalibrationDate, 12)
    )
    .map((e) => e.id);

  return {
    asOfDate: dataset.asOfDate,
    activeEmployeeIds: activeEmployees.map((e) => e.id),
    excludedEmployeeIds: dataset.employees
      .filter((e) => excludedSet.has(e.id))
      .map((e) => e.id),
    activeCount,
    staleAiCalibrationEmployeeIds,
    staleStandardCalibrationEmployeeIds,
    competencyStats,
    triggers: {
      busFactor: {
        status: busFactorStatus,
        items: busFactorItems,
      },
      criticalCoreGap: {
        count: criticalCoreItems.length,
        affectedEmployeeIds: Array.from(criticalAffectedSet),
        items: criticalCoreItems,
      },
      systemicFailure: {
        applicable: systemicApplicable,
        threshold: systemicThreshold,
        items: systemicItems,
      },
      potentialCalibration: {
        items: potentialItems,
        blockedStaleItems,
      },
    },
  };
}

/** Returns active colleagues (excluding self) at level 3-4, sorted by score desc then Russian name. */
export function getPeerExperts(
  dataset: MatrixDataset,
  employeeId: string,
  competencyId: CompetencyId,
  excludedEmployeeIds: readonly string[] = []
): PeerExpert[] {
  const excludedSet = new Set(excludedEmployeeIds);
  return dataset.employees
    .filter(
      (e) =>
        !excludedSet.has(e.id) &&
        e.id !== employeeId &&
        e.scores[competencyId] >= 3
    )
    .map((e) => ({
      id: e.id,
      name: e.name,
      score: e.scores[competencyId] as 3 | 4,
    }))
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.name.localeCompare(b.name, "ru");
    });
}

/** Builds complete slide-over Drawer detail for a single employee. */
export function getEmployeeDetail(
  dataset: MatrixDataset,
  employeeId: string,
  excludedEmployeeIds: readonly string[] = []
): EmployeeDetail | null {
  const employee = dataset.employees.find((e) => e.id === employeeId);
  if (!employee) return null;

  const excludedSet = new Set(excludedEmployeeIds);
  const potentialCalibration = evaluatePotentialForEmployee(
    employee,
    dataset.competencies,
    dataset.asOfDate
  );

  const competencyRows = dataset.competencies
    .map((comp, originalIndex) => {
      const score = employee.scores[comp.id];
      const target = getTargetLevel(comp, employee.grade);
      const gap = calculateGap(score, target);
      return {
        originalIndex,
        row: {
          competencyId: comp.id,
          competencyName: comp.name,
          categoryId: comp.categoryId,
          criticality: comp.criticality,
          ttlMonths: comp.ttlMonths,
          score,
          target,
          gap,
          isStale: isCalibrationStale(
            dataset.asOfDate,
            employee.lastCalibrationDate,
            comp.ttlMonths
          ),
          peerExperts:
            gap >= 1
              ? getPeerExperts(
                  dataset,
                  employee.id,
                  comp.id,
                  excludedEmployeeIds
                )
              : [],
        },
      };
    })
    .sort((a, b) => {
      if (b.row.gap !== a.row.gap) return b.row.gap - a.row.gap;
      if (a.row.criticality !== b.row.criticality) {
        return a.row.criticality === "core" ? -1 : 1;
      }
      return a.originalIndex - b.originalIndex;
    })
    .map((entry) => entry.row);

  return {
    employee,
    excluded: excludedSet.has(employee.id),
    coreClosedCount: potentialCalibration.coreClosedCount,
    coreTotalCount: potentialCalibration.coreTotalCount,
    aiCalibrationStale: potentialCalibration.aiCalibrationStale,
    standardCalibrationStale: potentialCalibration.standardCalibrationStale,
    potentialCalibration,
    competencyRows,
    artifacts: employee.artifacts,
  };
}

function matchesEmployeeGapFilter(
  emp: Employee,
  competencies: readonly Competency[],
  gapFilter: MatrixFilterState["gapFilter"]
): boolean {
  if (gapFilter === "with_gap") {
    return competencies.some(
      (c) => calculateGap(emp.scores[c.id], getTargetLevel(c, emp.grade)) >= 1
    );
  }
  if (gapFilter === "critical_gap") {
    return competencies.some(
      (c) =>
        c.criticality === "core" &&
        calculateGap(emp.scores[c.id], getTargetLevel(c, emp.grade)) >= 2
    );
  }
  return true;
}

function filterCompetencies(
  competencies: readonly Competency[],
  filterState: MatrixFilterState
): Competency[] {
  return competencies.filter((c) => {
    if (
      filterState.categoryId !== "all" &&
      c.categoryId !== filterState.categoryId
    ) {
      return false;
    }
    if (
      filterState.competencyId !== "all" &&
      c.id !== filterState.competencyId
    ) {
      return false;
    }
    if (
      filterState.criticality !== "all" &&
      c.criticality !== filterState.criticality
    ) {
      return false;
    }
    return true;
  });
}

/** Filters visible employees and competencies according to manager filters and active trigger. */
export function applyFilters(
  dataset: MatrixDataset,
  evaluation: MatrixEvaluation,
  filterState: MatrixFilterState
): {
  employees: Employee[];
  competencies: Competency[];
} {
  let competencies = filterCompetencies(dataset.competencies, filterState);

  if (filterState.activeTrigger === "bus_factor") {
    const ids = new Set(
      evaluation.triggers.busFactor.items.map((i) => i.competencyId)
    );
    competencies = competencies.filter((c) => ids.has(c.id));
  } else if (filterState.activeTrigger === "systemic_failure") {
    const ids = new Set(
      evaluation.triggers.systemicFailure.items.map((i) => i.competencyId)
    );
    competencies = competencies.filter((c) => ids.has(c.id));
  } else if (filterState.activeTrigger === "critical_core_gap") {
    const ids = new Set(
      evaluation.triggers.criticalCoreGap.items.map((i) => i.competencyId)
    );
    competencies = competencies.filter((c) => ids.has(c.id));
  }

  const normalizedSearch = filterState.search.trim().toLowerCase();
  const excludedSet = new Set(evaluation.excludedEmployeeIds);
  const potentialEmployeeIds = new Set(
    evaluation.triggers.potentialCalibration.items.map((i) => i.employeeId)
  );
  const filteredCompetencyIds = new Set(competencies.map((c) => c.id));
  const criticalEmployeeIdsFromFilteredComps = new Set(
    evaluation.triggers.criticalCoreGap.items
      .filter((item) => filteredCompetencyIds.has(item.competencyId))
      .map((item) => item.employeeId)
  );

  const employees = dataset.employees.filter((emp) => {
    if (normalizedSearch.length > 0) {
      const hay = `${emp.name} ${emp.focusArea}`.toLowerCase();
      if (!hay.includes(normalizedSearch)) return false;
    }
    if (filterState.grade !== "all" && emp.grade !== filterState.grade) {
      return false;
    }
    if (
      filterState.activeTrigger === "critical_core_gap" &&
      !criticalEmployeeIdsFromFilteredComps.has(emp.id)
    ) {
      return false;
    }
    if (
      filterState.activeTrigger === "potential_calibration" &&
      !potentialEmployeeIds.has(emp.id)
    ) {
      return false;
    }
    if (filterState.gapFilter === "critical_gap" && excludedSet.has(emp.id)) {
      return false;
    }
    if (!matchesEmployeeGapFilter(emp, competencies, filterState.gapFilter)) {
      return false;
    }
    return true;
  });

  if (filterState.activeTrigger === "critical_core_gap") {
    const visibleEmpIds = new Set(employees.map((e) => e.id));
    const narrowedCompIds = new Set(
      evaluation.triggers.criticalCoreGap.items
        .filter((item) => visibleEmpIds.has(item.employeeId))
        .map((item) => item.competencyId)
    );
    competencies = competencies.filter((c) => narrowedCompIds.has(c.id));
  }

  return { employees, competencies };
}

/** Computes What-If risk delta between full team and scenario with excluded employees. */
export function computeWhatIfDiff(
  dataset: MatrixDataset,
  excludedEmployeeIds: readonly string[]
): WhatIfDiff {
  const baseline = evaluateMatrix(dataset, []);
  const scenario = evaluateMatrix(dataset, excludedEmployeeIds);

  const newBusFactorCompetencyIds: CompetencyId[] = [];
  const droppedToZeroCompetencyIds: CompetencyId[] = [];
  const changedSet = new Set<CompetencyId>();

  if (scenario.activeCount > 0) {
    for (const comp of dataset.competencies) {
      const baseStat = baseline.competencyStats[comp.id];
      const nextStat = scenario.competencyStats[comp.id];
      if (baseStat.carriersCount > 1 && nextStat.carriersCount <= 1) {
        newBusFactorCompetencyIds.push(comp.id);
      }
      if (baseStat.carriersCount > 0 && nextStat.carriersCount === 0) {
        droppedToZeroCompetencyIds.push(comp.id);
      }
      if (baseStat.busFactorStatus !== nextStat.busFactorStatus) {
        changedSet.add(comp.id);
      }
    }
  } else if (baseline.activeCount > 0) {
    for (const comp of dataset.competencies) {
      changedSet.add(comp.id);
    }
  }

  const baseSystemic = new Set(
    baseline.triggers.systemicFailure.items.map((i) => i.competencyId)
  );
  const nextSystemic = new Set(
    scenario.triggers.systemicFailure.items.map((i) => i.competencyId)
  );
  const systemicComparable = scenario.triggers.systemicFailure.applicable;

  const newSystemicFailureCompetencyIds = systemicComparable
    ? dataset.competencies
        .filter((c) => !baseSystemic.has(c.id) && nextSystemic.has(c.id))
        .map((c) => c.id)
    : [];
  const resolvedSystemicFailureCompetencyIds = systemicComparable
    ? dataset.competencies
        .filter((c) => baseSystemic.has(c.id) && !nextSystemic.has(c.id))
        .map((c) => c.id)
    : [];

  for (const id of newBusFactorCompetencyIds) changedSet.add(id);
  for (const id of droppedToZeroCompetencyIds) changedSet.add(id);
  for (const id of newSystemicFailureCompetencyIds) changedSet.add(id);
  for (const id of resolvedSystemicFailureCompetencyIds) changedSet.add(id);

  const changedCompetencyIds = dataset.competencies
    .map((c) => c.id)
    .filter((id) => changedSet.has(id));

  return {
    excludedEmployeeIds: scenario.excludedEmployeeIds,
    activeCount: scenario.activeCount,
    newBusFactorCompetencyIds,
    droppedToZeroCompetencyIds,
    newSystemicFailureCompetencyIds,
    resolvedSystemicFailureCompetencyIds,
    changedCompetencyIds,
  };
}

/** Builds a deterministic structured 1-on-1 agenda from real gaps, growth zones to level 3, next BARS level, and active level 3-4 peers. */
export function buildOneOnOneAgenda(
  dataset: MatrixDataset,
  detail: EmployeeViewerDetail,
  roleMode: MatrixFilterState["roleMode"] = "manager",
  excludedEmployeeIds: readonly string[] = []
): string {
  const compById = new Map(dataset.competencies.map((c) => [c.id, c]));
  const gapRows = detail.competencyRows.filter((row) => row.gap >= 1);
  const growthLevel2Rows = detail.competencyRows.filter(
    (row) => row.gap === 0 && row.criticality === "core" && row.score === 2
  );
  const effectiveExcluded = roleMode === "manager" ? excludedEmployeeIds : [];

  const formatPeerList = (peers: readonly PeerExpert[]): string => {
    if (peers.length === 0) {
      return "Нет доступных носителей уровня 3+ в активном составе";
    }
    return roleMode === "employee"
      ? peers.map((p) => p.name).join(", ")
      : peers.map((p) => `${p.name} (уровень ${p.score})`).join(", ");
  };

  const lines: string[] = [
    `Повестка 1-on-1: ${detail.employee.name} (${detail.employee.grade})`,
    `Срез на дату: ${dataset.asOfDate}`,
    `Статус Ядра: ${detail.coreClosedCount} из ${detail.coreTotalCount} закрыто`,
  ];

  const staleNotes: string[] = [];
  if (detail.aiCalibrationStale) {
    staleNotes.push("AI-компетенции (>180 дн.)");
  }
  if (detail.standardCalibrationStale) {
    staleNotes.push("базовые компетенции (>365 дн.)");
  }
  if (staleNotes.length > 0) {
    lines.push(`Требуется обновление калибровки: ${staleNotes.join(", ")}`);
  }

  lines.push("");

  if (gapRows.length === 0) {
    lines.push("1. Разрывов относительно цели текущего грейда нет.");
    lines.push(
      "2. Поддержание актуальности артефактов (TTL) и добровольный обмен опытом с коллегами (по согласию)."
    );
  } else {
    lines.push(`Зоны развития по приоритету (${gapRows.length}):`);
    for (const [index, row] of gapRows.entries()) {
      const comp = compById.get(row.competencyId);
      const nextLevel = Math.min(4, row.score + 1);
      const nextBars = (comp?.barsIndicators[nextLevel] ?? "").replace(
        /^\d+\s*-\s*/,
        ""
      );
      const criticalityLabel =
        row.criticality === "core" ? "Ядро" : "Специализация";

      lines.push(
        `${index + 1}. ${row.competencyName} [${criticalityLabel}]: факт ${row.score}, цель ${row.target} (разрыв -${row.gap})`
      );
      if (nextBars) {
        lines.push(`   Следующий шаг BARS (уровень ${nextLevel}): ${nextBars}`);
      }
      if (comp?.verifiableArtifacts) {
        if (row.score === 0) {
          lines.push(
            `   Ориентир артефактов на перспективу (уровни 2-4, первый шаг - уровень 1): ${comp.verifiableArtifacts}`
          );
        } else {
          lines.push(`   Ориентир артефакта: ${comp.verifiableArtifacts}`);
        }
      }
      lines.push(
        `   Добровольная опция обмена опытом (коллеги уровня 3-4, по согласию): ${formatPeerList(row.peerExperts)}`
      );
    }
  }

  if (growthLevel2Rows.length > 0) {
    lines.push("");
    lines.push(
      `Зоны роста на уровень 3 (следующий шаг, ${growthLevel2Rows.length}):`
    );
    for (const [index, row] of growthLevel2Rows.entries()) {
      const comp = compById.get(row.competencyId);
      const nextBars3 = (comp?.barsIndicators[3] ?? "").replace(
        /^\d+\s*-\s*/,
        ""
      );
      const peers = getPeerExperts(
        dataset,
        detail.employee.id,
        row.competencyId,
        effectiveExcluded
      );
      lines.push(
        `${index + 1}. ${row.competencyName} [Ядро]: уровень ${row.score} (цель 3)`
      );
      if (nextBars3) {
        lines.push(`   Критерий BARS (уровень 3): ${nextBars3}`);
      }
      lines.push(
        `   Добровольная опция обмена опытом (коллеги уровня 3-4, по согласию): ${formatPeerList(peers)}`
      );
    }
  }

  return lines.join("\n");
}

/** Projects dataset and analytics into strict manager or employee RBAC view. */
export function buildRbacView(
  dataset: MatrixDataset,
  filterState: MatrixFilterState
): RbacView {
  if (filterState.roleMode === "manager") {
    const evaluation = evaluateMatrix(dataset, filterState.excludedEmployeeIds);
    const effectiveExcludedIds = evaluation.excludedEmployeeIds;
    const filtered = applyFilters(dataset, evaluation, filterState);
    return {
      roleMode: "manager",
      canToggleExclude: true,
      effectiveExcludedIds,
      evaluation,
      visibleEmployees: filtered.employees,
      visibleCompetencies: filtered.competencies,
    };
  }

  const viewerEmployee = dataset.employees.find(
    (e) => e.id === filterState.viewerEmployeeId
  );
  if (!viewerEmployee) {
    throw new Error(
      `Unknown viewerEmployeeId: ${filterState.viewerEmployeeId}`
    );
  }

  // Employee mode always evaluates on full active team (no what-if exclusions allowed)
  const internalEval = evaluateMatrix(dataset, []);
  const fullDetail = getEmployeeDetail(dataset, viewerEmployee.id, [])!;
  const { potentialCalibration: _omittedPotential, ...viewerDetail } =
    fullDetail;

  let visibleCompetencies = filterCompetencies(
    dataset.competencies,
    filterState
  );
  if (filterState.gapFilter === "with_gap") {
    visibleCompetencies = visibleCompetencies.filter(
      (c) =>
        calculateGap(
          viewerEmployee.scores[c.id],
          getTargetLevel(c, viewerEmployee.grade)
        ) >= 1
    );
  } else if (filterState.gapFilter === "critical_gap") {
    visibleCompetencies = visibleCompetencies.filter(
      (c) =>
        c.criticality === "core" &&
        calculateGap(
          viewerEmployee.scores[c.id],
          getTargetLevel(c, viewerEmployee.grade)
        ) >= 2
    );
  }

  const systemicIds = new Set(
    internalEval.triggers.systemicFailure.items.map((i) => i.competencyId)
  );
  const busFactorIds = new Set(
    internalEval.triggers.busFactor.items.map((i) => i.competencyId)
  );

  const teamSummary = visibleCompetencies.map((comp) => {
    return {
      competencyId: comp.id,
      competencyName: comp.name,
      criticality: comp.criticality,
      isTeamFocus: systemicIds.has(comp.id) || busFactorIds.has(comp.id),
    };
  });

  const criticalGapCount = viewerDetail.competencyRows.filter(
    (r) => r.criticality === "core" && r.gap >= 2
  ).length;

  const teamFocusCount = dataset.competencies.filter(
    (c) => systemicIds.has(c.id) || busFactorIds.has(c.id)
  ).length;

  return {
    roleMode: "employee",
    canToggleExclude: false,
    effectiveExcludedIds: [],
    viewerEmployee,
    visibleEmployees: [viewerEmployee],
    visibleCompetencies,
    viewerDetail,
    personalSummary: {
      coreClosedCount: viewerDetail.coreClosedCount,
      coreTotalCount: viewerDetail.coreTotalCount,
      criticalGapCount,
      aiCalibrationStale: viewerDetail.aiCalibrationStale,
      standardCalibrationStale: viewerDetail.standardCalibrationStale,
      teamFocusCount,
    },
    teamSummary,
  };
}
