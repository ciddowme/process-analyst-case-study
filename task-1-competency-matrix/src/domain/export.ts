import {
  buildRbacView,
  calculateGap,
  getEmployeeDetail,
  getTargetLevel,
  isCalibrationStale,
} from "./analytics";
import {
  COMPETENCY_IDS,
  JsonExportSchema,
  type CompetencyId,
  type Employee,
  type EmployeeScores,
  type JsonExport,
  type MatrixDataset,
  type MatrixFilterState,
  type Score,
} from "./schema";

const FORMULA_INJECTION_PREFIX = /^(?:[=+\-@\t\r\n]|[\s\u00A0]+[=+\-@])/;
const CSV_NEEDS_QUOTING = /[",\n\r]/;
const MANAGER_CB_DISCLAIMER =
  "Только повод для калибровочной комиссии; не дает автоматического повышения грейда или оклада без бизнес-результата, роли и бюджета ФОТ.";

/** Neutralizes spreadsheet formula injection and applies RFC 4180 CSV escaping. */
export function sanitizeCsvCell(
  value: string | number | boolean | null | undefined
): string {
  const raw = value === null || value === undefined ? "" : String(value);
  const formulaSafe = FORMULA_INJECTION_PREFIX.test(raw) ? `'${raw}` : raw;
  if (CSV_NEEDS_QUOTING.test(formulaSafe)) {
    return `"${formulaSafe.replaceAll('"', '""')}"`;
  }
  return formulaSafe;
}

function buildEmployeeGapsMap(
  dataset: MatrixDataset,
  employee: Employee
): EmployeeScores {
  const entries = COMPETENCY_IDS.map((compId) => {
    const comp = dataset.competencies.find((c) => c.id === compId)!;
    const gap = calculateGap(
      employee.scores[compId],
      getTargetLevel(comp, employee.grade)
    ) as Score;
    return [compId, gap] as const;
  });
  return Object.fromEntries(entries) as EmployeeScores;
}

/** Builds RBAC-safe JSON export validated against JsonExportSchema. */
export function buildJsonExport(
  dataset: MatrixDataset,
  filterState: MatrixFilterState
): JsonExport {
  const view = buildRbacView(dataset, filterState);

  if (view.roleMode === "manager") {
    const { evaluation } = view;
    const excludedSet = new Set(view.effectiveExcludedIds);

    const payload: JsonExport = {
      syntheticData: true,
      syntheticNotice: dataset.syntheticNotice,
      cbDisclaimer: MANAGER_CB_DISCLAIMER,
      title: dataset.title,
      asOfDate: dataset.asOfDate,
      roleMode: "manager",
      appliedFilters: {
        ...filterState,
        excludedEmployeeIds: view.effectiveExcludedIds,
      },
      activeEmployeeCount: evaluation.activeCount,
      excludedEmployeeIds: view.effectiveExcludedIds,
      staleAiCalibrationEmployeeIds: evaluation.staleAiCalibrationEmployeeIds,
      staleStandardCalibrationEmployeeIds:
        evaluation.staleStandardCalibrationEmployeeIds,
      competencySummaries: dataset.competencies.map((comp) => {
        const stat = evaluation.competencyStats[comp.id];
        return {
          competencyId: comp.id,
          competencyName: comp.name,
          criticality: comp.criticality,
          carriersCount: stat.carriersCount,
          staleCarrierEmployeeIds: stat.staleCarrierEmployeeIds,
          underTargetCount: stat.underTargetEmployeeIds.length,
          busFactorStatus: stat.busFactorStatus,
        };
      }),
      triggers: {
        busFactor: evaluation.triggers.busFactor.items.map((item) => ({
          competencyId: item.competencyId,
          carriersCount: item.carriersCount,
          severity: item.severity,
        })),
        criticalCoreGaps: evaluation.triggers.criticalCoreGap.items.map(
          (item) => ({
            employeeId: item.employeeId,
            competencyId: item.competencyId,
            score: item.score,
            target: item.target,
            gap: item.gap,
          })
        ),
        systemicFailures: evaluation.triggers.systemicFailure.items.map(
          (item) => ({
            competencyId: item.competencyId,
            underTargetCount: item.underTargetCount,
            activeCount: item.activeCount,
          })
        ),
        potentialCalibrations:
          evaluation.triggers.potentialCalibration.items.map((item) => ({
            employeeId: item.employeeId,
            currentGrade: item.currentGrade,
            nextGrade: item.nextGrade,
            aiCalibrationStale: item.aiCalibrationStale,
            standardCalibrationStale: item.standardCalibrationStale,
          })),
        blockedStaleCalibrations:
          evaluation.triggers.potentialCalibration.blockedStaleItems.map(
            (item) => ({
              employeeId: item.employeeId,
              currentGrade: item.currentGrade,
              nextGrade: item.nextGrade,
              aiCalibrationStale: item.aiCalibrationStale,
              standardCalibrationStale: item.standardCalibrationStale,
            })
          ),
      },
      employees:
        view.visibleCompetencies.length === 0
          ? []
          : view.visibleEmployees.map((emp) => {
              const detail = getEmployeeDetail(
                dataset,
                emp.id,
                view.effectiveExcludedIds
              )!;
              const isExcluded = excludedSet.has(emp.id);
              return {
                id: emp.id,
                name: emp.name,
                grade: emp.grade,
                tenureYears: emp.tenureYears,
                focusArea: emp.focusArea,
                lastCalibrationDate: emp.lastCalibrationDate,
                excluded: isExcluded,
                aiCalibrationStale: detail.aiCalibrationStale,
                standardCalibrationStale: detail.standardCalibrationStale,
                coreClosedCount: detail.coreClosedCount,
                coreTotalCount: detail.coreTotalCount,
                potentialCalibration: isExcluded
                  ? {
                      status: "excluded",
                      eligible: false,
                      nextGrade: null,
                      aiCalibrationStale: detail.aiCalibrationStale,
                      standardCalibrationStale: detail.standardCalibrationStale,
                    }
                  : {
                      status: detail.potentialCalibration.status,
                      eligible: detail.potentialCalibration.eligible,
                      nextGrade: detail.potentialCalibration.nextGrade,
                      aiCalibrationStale:
                        detail.potentialCalibration.aiCalibrationStale,
                      standardCalibrationStale:
                        detail.potentialCalibration.standardCalibrationStale,
                    },
                scores: emp.scores,
                gaps: buildEmployeeGapsMap(dataset, emp),
                artifacts: emp.artifacts,
              };
            }),
    };

    return JsonExportSchema.parse(payload);
  }

  const { viewerEmployee, viewerDetail, teamSummary } = view;
  const visibleCompIds = new Set(view.visibleCompetencies.map((c) => c.id));
  const payload: JsonExport = {
    syntheticData: true,
    syntheticNotice: dataset.syntheticNotice,
    title: dataset.title,
    asOfDate: dataset.asOfDate,
    roleMode: "employee",
    viewerEmployeeId: viewerEmployee.id,
    viewerProfile: {
      id: viewerEmployee.id,
      name: viewerEmployee.name,
      grade: viewerEmployee.grade,
      tenureYears: viewerEmployee.tenureYears,
      focusArea: viewerEmployee.focusArea,
      lastCalibrationDate: viewerEmployee.lastCalibrationDate,
      aiCalibrationStale: viewerDetail.aiCalibrationStale,
      standardCalibrationStale: viewerDetail.standardCalibrationStale,
      coreClosedCount: viewerDetail.coreClosedCount,
      coreTotalCount: viewerDetail.coreTotalCount,
      scores: viewerEmployee.scores,
      gaps: buildEmployeeGapsMap(dataset, viewerEmployee),
      artifacts: viewerEmployee.artifacts,
      peerExperts: viewerDetail.competencyRows
        .filter((row) => visibleCompIds.has(row.competencyId) && row.gap >= 1)
        .map((row) => ({
          competencyId: row.competencyId,
          competencyName: row.competencyName,
          gap: row.gap,
          experts: row.peerExperts.map((peer) => ({
            id: peer.id,
            name: peer.name,
          })),
        })),
    },
    teamSummary,
  };

  return JsonExportSchema.parse(payload);
}

/** Builds RBAC-safe UTF-8 BOM CSV export with formula injection protection. */
export function buildCsvExport(
  dataset: MatrixDataset,
  filterState: MatrixFilterState
): string {
  const view = buildRbacView(dataset, filterState);
  const competencies = view.visibleCompetencies;
  const excludedSet = new Set(view.effectiveExcludedIds);
  const isManager = view.roleMode === "manager";

  const competencyHeaders = competencies.flatMap((c) => [
    `${c.id}_score`,
    `${c.id}_gap`,
  ]);

  const headerCells = [
    "id",
    "name",
    "grade",
    "tenureYears",
    "focusArea",
    "lastCalibrationDate",
    "roleMode",
    "asOfDate",
    "syntheticNotice",
    "excluded",
    "coreClosedCount",
    "coreTotalCount",
    "aiCalibrationStale",
    "standardCalibrationStale",
    ...(isManager ? ["potentialCalibration", "cbDisclaimer"] : []),
    ...competencyHeaders,
  ];

  const isTableEmpty =
    view.visibleEmployees.length === 0 || competencies.length === 0;

  const rows = isTableEmpty
    ? [
        [
          "__no_rows__",
          "",
          "",
          "",
          "",
          "",
          view.roleMode,
          dataset.asOfDate,
          dataset.syntheticNotice,
          "",
          "",
          "",
          "",
          "",
          ...(isManager ? ["", MANAGER_CB_DISCLAIMER] : []),
          ...competencyHeaders.map(() => ""),
        ]
          .map(sanitizeCsvCell)
          .join(","),
      ]
    : view.visibleEmployees.map((emp) => {
          const isExcluded = excludedSet.has(emp.id);
          const managerDetail = isManager
            ? getEmployeeDetail(dataset, emp.id, view.effectiveExcludedIds)!
            : null;
          const coreClosedCount =
            view.roleMode === "employee"
              ? view.viewerDetail.coreClosedCount
              : managerDetail!.coreClosedCount;
          const coreTotalCount =
            view.roleMode === "employee"
              ? view.viewerDetail.coreTotalCount
              : managerDetail!.coreTotalCount;

          const competencyCells = competencies.flatMap((comp) => {
            const score = emp.scores[comp.id as CompetencyId];
            const target = getTargetLevel(comp, emp.grade);
            const gap = calculateGap(score, target);
            return [score, gap];
          });

          const baseCells: Array<string | number> = [
            emp.id,
            emp.name,
            emp.grade,
            emp.tenureYears,
            emp.focusArea,
            emp.lastCalibrationDate,
            view.roleMode,
            dataset.asOfDate,
            dataset.syntheticNotice,
            isExcluded ? "excluded" : "active",
            coreClosedCount,
            coreTotalCount,
            isCalibrationStale(dataset.asOfDate, emp.lastCalibrationDate, 6)
              ? "stale"
              : "ok",
            isCalibrationStale(dataset.asOfDate, emp.lastCalibrationDate, 12)
              ? "stale"
              : "ok",
          ];

          if (isManager && managerDetail) {
            const potentialStatus = isExcluded
              ? "excluded"
              : managerDetail.potentialCalibration.status === "not_ready"
                ? "none"
                : managerDetail.potentialCalibration.status;
            baseCells.push(potentialStatus, MANAGER_CB_DISCLAIMER);
          }

          return [...baseCells, ...competencyCells]
            .map(sanitizeCsvCell)
            .join(",");
        });

  const csvBody = [headerCells.map(sanitizeCsvCell).join(","), ...rows].join(
    "\n"
  );
  return `\uFEFF${csvBody}`;
}
