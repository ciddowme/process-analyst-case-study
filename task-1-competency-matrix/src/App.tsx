import { useMemo, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { MATRIX_DATASET } from "@/domain/dataset";
import {
  buildRbacView,
  computeWhatIfDiff,
  createDefaultFilterState,
  getEmployeeDetail,
} from "@/domain/analytics";
import { buildCsvExport, buildJsonExport } from "@/domain/export";
import type {
  CompetencyId,
  MatrixFilterState,
  RoleMode,
  TriggerFilter,
} from "@/domain/schema";
import { AiLogView } from "@/components/matrix/AiLogView";
import { CompetencySheet } from "@/components/matrix/CompetencySheet";
import { EmployeeDrawer } from "@/components/matrix/EmployeeDrawer";
import { FilterBar } from "@/components/matrix/FilterBar";
import { HeatmapMatrix } from "@/components/matrix/HeatmapMatrix";
import { LiveSummaryAndDiff } from "@/components/matrix/LiveSummaryAndDiff";
import { MatrixHeader, type AppTab } from "@/components/matrix/MatrixHeader";
import { MethodologyView } from "@/components/matrix/MethodologyView";
import { TriggerKpiStrip } from "@/components/matrix/TriggerKpiStrip";

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function App() {
  const [activeTab, setActiveTab] = useState<AppTab>("matrix");
  const [filterState, setFilterState] = useState<MatrixFilterState>(() =>
    createDefaultFilterState("e05")
  );
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string | null>(
    null
  );
  const [selectedCompetencyId, setSelectedCompetencyId] =
    useState<CompetencyId | null>(null);

  const fallbackEmployeeId = MATRIX_DATASET.employees[0]?.id ?? "e05";
  const safeViewerEmployeeId = MATRIX_DATASET.employees.some(
    (e) => e.id === filterState.viewerEmployeeId
  )
    ? filterState.viewerEmployeeId
    : MATRIX_DATASET.employees.some((e) => e.id === "e05")
      ? "e05"
      : fallbackEmployeeId;

  const safeFilterState = useMemo<MatrixFilterState>(
    () => ({
      ...filterState,
      viewerEmployeeId: safeViewerEmployeeId,
    }),
    [filterState, safeViewerEmployeeId]
  );

  const rbacView = useMemo(
    () => buildRbacView(MATRIX_DATASET, safeFilterState),
    [safeFilterState]
  );

  const whatIfDiff = useMemo(() => {
    if (
      rbacView.roleMode !== "manager" ||
      rbacView.effectiveExcludedIds.length === 0
    ) {
      return null;
    }
    return computeWhatIfDiff(MATRIX_DATASET, rbacView.effectiveExcludedIds);
  }, [rbacView]);

  const selectedEmployeeDetail = useMemo(() => {
    if (!selectedEmployeeId) return null;
    if (rbacView.roleMode === "employee") {
      return rbacView.viewerDetail;
    }
    return getEmployeeDetail(
      MATRIX_DATASET,
      selectedEmployeeId,
      rbacView.effectiveExcludedIds
    );
  }, [selectedEmployeeId, rbacView]);

  const selectedCompetency = useMemo(() => {
    if (!selectedCompetencyId) return null;
    return (
      MATRIX_DATASET.competencies.find((c) => c.id === selectedCompetencyId) ??
      null
    );
  }, [selectedCompetencyId]);

  const handleReset = () => {
    setFilterState((prev) => ({
      ...createDefaultFilterState(safeViewerEmployeeId),
      roleMode: prev.roleMode,
    }));
    setSelectedEmployeeId(null);
    setSelectedCompetencyId(null);
  };

  const handleRoleModeChange = (nextRole: RoleMode) => {
    setSelectedEmployeeId(null);
    setFilterState((prev) => ({
      ...prev,
      roleMode: nextRole,
      activeTrigger: nextRole === "employee" ? "none" : prev.activeTrigger,
      search: nextRole === "employee" ? "" : prev.search,
      grade: nextRole === "employee" ? "all" : prev.grade,
      excludedEmployeeIds:
        nextRole === "employee" ? [] : prev.excludedEmployeeIds,
    }));
  };

  const handleViewerEmployeeChange = (employeeId: string) => {
    setSelectedEmployeeId((prev) => (prev ? employeeId : null));
    setFilterState((prev) => ({
      ...prev,
      viewerEmployeeId: employeeId,
    }));
  };

  const handleToggleTrigger = (trigger: Exclude<TriggerFilter, "none">) => {
    setFilterState((prev) => ({
      ...prev,
      activeTrigger: prev.activeTrigger === trigger ? "none" : trigger,
    }));
  };

  const handleToggleExcludeEmployee = (employeeId: string) => {
    setFilterState((prev) => {
      const exists = prev.excludedEmployeeIds.includes(employeeId);
      return {
        ...prev,
        excludedEmployeeIds: exists
          ? prev.excludedEmployeeIds.filter((id) => id !== employeeId)
          : [...prev.excludedEmployeeIds, employeeId],
      };
    });
  };

  const handleClearExclusions = () => {
    setFilterState((prev) => ({
      ...prev,
      excludedEmployeeIds: [],
    }));
  };

  const handleShowBusFactorRisks = () => {
    setActiveTab("matrix");
    setSelectedEmployeeId(null);
    setFilterState({
      ...createDefaultFilterState(safeViewerEmployeeId),
      roleMode: "manager",
      activeTrigger: "bus_factor",
    });
  };

  const handleRunStressTest = () => {
    setActiveTab("matrix");
    setSelectedEmployeeId(null);
    setFilterState({
      ...createDefaultFilterState(safeViewerEmployeeId),
      roleMode: "manager",
      excludedEmployeeIds: ["e01"],
    });
  };

  const handleExportJson = () => {
    const payload = buildJsonExport(MATRIX_DATASET, safeFilterState);
    const jsonText = JSON.stringify(payload, null, 2);
    const blob = new Blob([jsonText], {
      type: "application/json;charset=utf-8",
    });
    triggerDownload(
      blob,
      `competency-matrix-${safeFilterState.roleMode}-${MATRIX_DATASET.asOfDate}.json`
    );
  };

  const handleExportCsv = () => {
    const csvText = buildCsvExport(MATRIX_DATASET, safeFilterState);
    const blob = new Blob([csvText], {
      type: "text/csv;charset=utf-8",
    });
    triggerDownload(
      blob,
      `competency-matrix-${safeFilterState.roleMode}-${MATRIX_DATASET.asOfDate}.csv`
    );
  };

  return (
    <MotionConfig reducedMotion="user">
      <TooltipProvider delayDuration={150}>
        <div className="min-h-screen bg-white text-[#111827]">
          <MatrixHeader
            activeTab={activeTab}
            onTabChange={setActiveTab}
            roleMode={safeFilterState.roleMode}
            onRoleModeChange={handleRoleModeChange}
            viewerEmployeeId={safeViewerEmployeeId}
            onViewerEmployeeChange={handleViewerEmployeeChange}
            employees={MATRIX_DATASET.employees}
            view={rbacView}
            asOfDate={MATRIX_DATASET.asOfDate}
            activeTrigger={safeFilterState.activeTrigger}
            onClearTrigger={() =>
              setFilterState((prev) => ({ ...prev, activeTrigger: "none" }))
            }
            onReset={handleReset}
            onExportJson={handleExportJson}
            onExportCsv={handleExportCsv}
            onPrintMethodology={() => window.print()}
          />

          <main className="mx-auto flex max-w-[1440px] flex-col px-4 py-2 sm:px-6">
            <AnimatePresence mode="wait" initial={false}>
              {activeTab === "matrix" ? (
                <motion.div
                  key="tab-matrix"
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -2 }}
                  transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
                  className="flex flex-col gap-2"
                >
                  <LiveSummaryAndDiff
                    view={rbacView}
                    employees={MATRIX_DATASET.employees}
                    competencies={MATRIX_DATASET.competencies}
                    whatIfDiff={whatIfDiff}
                    onRestoreEmployee={handleToggleExcludeEmployee}
                    onClearExclusions={handleClearExclusions}
                  />

                  <TriggerKpiStrip
                    view={rbacView}
                    employees={MATRIX_DATASET.employees}
                    competencies={MATRIX_DATASET.competencies}
                    asOfDate={MATRIX_DATASET.asOfDate}
                    activeTrigger={safeFilterState.activeTrigger}
                    onToggleTrigger={handleToggleTrigger}
                  />

                  <FilterBar
                    filterState={safeFilterState}
                    categories={MATRIX_DATASET.categories}
                    competencies={MATRIX_DATASET.competencies}
                    shownEmployeesCount={rbacView.visibleEmployees.length}
                    totalEmployeesCount={MATRIX_DATASET.employees.length}
                    shownCompetenciesCount={rbacView.visibleCompetencies.length}
                    totalCompetenciesCount={MATRIX_DATASET.competencies.length}
                    onChange={(patch) =>
                      setFilterState((prev) => ({ ...prev, ...patch }))
                    }
                    onShowBusFactorRisks={handleShowBusFactorRisks}
                    onRunStressTest={handleRunStressTest}
                    onToggleEmployeeGaps={() =>
                      setFilterState((prev) => ({
                        ...prev,
                        gapFilter:
                          prev.gapFilter === "with_gap" ? "all" : "with_gap",
                      }))
                    }
                    onOpenMyCard={() => setSelectedEmployeeId(safeViewerEmployeeId)}
                  />

                  <HeatmapMatrix
                    view={rbacView}
                    categories={MATRIX_DATASET.categories}
                    asOfDate={MATRIX_DATASET.asOfDate}
                    changedCompetencyIds={whatIfDiff?.changedCompetencyIds ?? []}
                    onSelectEmployee={(empId) => {
                      setSelectedCompetencyId(null);
                      setSelectedEmployeeId(empId);
                    }}
                    onSelectCompetency={(compId) => {
                      setSelectedEmployeeId(null);
                      setSelectedCompetencyId(compId);
                    }}
                    onToggleExcludeEmployee={handleToggleExcludeEmployee}
                    onResetFilters={handleReset}
                  />
                </motion.div>
              ) : activeTab === "methodology" ? (
                <motion.div
                  key="tab-methodology"
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -2 }}
                  transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
                >
                  <MethodologyView
                    dataset={MATRIX_DATASET}
                    roleMode={safeFilterState.roleMode}
                  />
                </motion.div>
              ) : (
                <motion.div
                  key="tab-ai-log"
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -2 }}
                  transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
                >
                  <AiLogView />
                </motion.div>
              )}
            </AnimatePresence>
          </main>

          <EmployeeDrawer
            open={selectedEmployeeId !== null}
            onOpenChange={(isOpen) => {
              if (!isOpen) setSelectedEmployeeId(null);
            }}
            dataset={MATRIX_DATASET}
            roleMode={rbacView.roleMode}
            excludedEmployeeIds={rbacView.effectiveExcludedIds}
            detail={selectedEmployeeDetail}
            onSelectCompetency={(compId) => {
              setSelectedEmployeeId(null);
              setSelectedCompetencyId(compId);
            }}
          />

          <CompetencySheet
            open={selectedCompetencyId !== null}
            onOpenChange={(isOpen) => {
              if (!isOpen) setSelectedCompetencyId(null);
            }}
            dataset={MATRIX_DATASET}
            view={rbacView}
            competency={selectedCompetency}
          />
        </div>
      </TooltipProvider>
    </MotionConfig>
  );
}

export default App;
