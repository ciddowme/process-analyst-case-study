import { AnimatePresence, motion } from "motion/react";
import { RotateCcw, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { RbacView, WhatIfDiff } from "@/domain/analytics";
import type { Competency, CompetencyId, Employee } from "@/domain/schema";

interface LiveSummaryAndDiffProps {
  view: RbacView;
  employees: readonly Employee[];
  competencies: readonly Competency[];
  whatIfDiff: WhatIfDiff | null;
  onRestoreEmployee: (employeeId: string) => void;
  onClearExclusions: () => void;
}

function getCompetencyNames(
  ids: readonly CompetencyId[],
  competencyMap: Map<CompetencyId, Competency>
): string[] {
  return ids
    .map(
      (id) => competencyMap.get(id)?.shortName ?? competencyMap.get(id)?.name ?? id
    )
    .filter((name) => name.length > 0);
}

export function LiveSummaryAndDiff({
  view,
  employees,
  competencies,
  whatIfDiff,
  onRestoreEmployee,
  onClearExclusions,
}: LiveSummaryAndDiffProps) {
  if (view.roleMode !== "manager") {
    return null;
  }

  const employeeMap = new Map(employees.map((e) => [e.id, e]));
  const competencyMap = new Map(competencies.map((c) => [c.id, c]));

  const hasExclusions =
    whatIfDiff !== null && whatIfDiff.excludedEmployeeIds.length > 0;

  const excludedItems = hasExclusions
    ? whatIfDiff.excludedEmployeeIds.map((id) => {
        const emp = employeeMap.get(id);
        return {
          id,
          label: emp ? `${emp.name} (${emp.grade})` : id,
        };
      })
    : [];

  const newBfNames = hasExclusions
    ? getCompetencyNames(whatIfDiff.newBusFactorCompetencyIds, competencyMap)
    : [];
  const droppedZeroNames = hasExclusions
    ? getCompetencyNames(whatIfDiff.droppedToZeroCompetencyIds, competencyMap)
    : [];
  const changedNames = hasExclusions
    ? getCompetencyNames(whatIfDiff.changedCompetencyIds, competencyMap)
    : [];
  const otherChangedNames = changedNames.filter(
    (name) => !newBfNames.includes(name) && !droppedZeroNames.includes(name)
  );

  return (
    <AnimatePresence initial={false}>
      {hasExclusions && whatIfDiff && (
        <motion.section
          key="what-if-diff"
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
          aria-label="Дельта моделирования What-If Diff"
          data-testid="what-if-diff-banner"
          className="flex flex-col gap-1.5 border-b border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-xs text-[#111827] sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge className="border border-[#F59E0B] bg-[#FEF3C7] text-[11px] font-semibold text-[#78350F] hover:bg-[#FEF3C7]">
                What-If Diff
              </Badge>
              <span className="font-medium tabular-nums">
                Исключены ({excludedItems.length}, активно{" "}
                {whatIfDiff.activeCount} из {employees.length}):
              </span>
              {excludedItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`what-if-restore-${item.id}`}
                  onClick={() => onRestoreEmployee(item.id)}
                  title={`Вернуть ${item.label} в расчет`}
                  className="inline-flex items-center gap-1 rounded-md border border-[#F59E0B]/60 bg-white px-2 py-0.5 text-[11px] font-medium text-[#78350F] transition-colors hover:bg-[#FEF3C7] active:scale-[0.98]"
                >
                  <X className="size-3" />
                  Вернуть: {item.label}
                </button>
              ))}
            </div>

            {whatIfDiff.activeCount === 0 ? (
              <p className="text-xs text-[#6B7280]">
                Нет активных сотрудников в расчете - командные триггеры приостановлены
              </p>
            ) : (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-0.5 text-xs text-[#4B5563] tabular-nums">
                <span>
                  Новых Bus Factor ≤ 1:{" "}
                  <strong className="text-[#991B1B]">
                    +{whatIfDiff.newBusFactorCompetencyIds.length}
                  </strong>
                  {newBfNames.length > 0 ? ` (${newBfNames.join(", ")})` : ""}
                </span>
                {droppedZeroNames.length > 0 && (
                  <span>
                    Упали до 0 носителей:{" "}
                    <strong className="text-[#991B1B]">
                      {droppedZeroNames.join(", ")}
                    </strong>
                  </span>
                )}
                {otherChangedNames.length > 0 && (
                  <span>
                    Изменили статус:{" "}
                    <strong className="text-[#111827]">
                      {otherChangedNames.join(", ")}
                    </strong>
                  </span>
                )}
                {whatIfDiff.newSystemicFailureCompetencyIds.length > 0 && (
                  <span>
                    Новых системных провалов: +
                    {whatIfDiff.newSystemicFailureCompetencyIds.length}
                  </span>
                )}
                {whatIfDiff.resolvedSystemicFailureCompetencyIds.length > 0 && (
                  <span>
                    Снято системных провалов: -
                    {whatIfDiff.resolvedSystemicFailureCompetencyIds.length}
                  </span>
                )}
              </div>
            )}
          </div>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            data-testid="what-if-restore-btn"
            onClick={onClearExclusions}
            className="h-7 shrink-0 text-xs font-medium text-[#78350F] hover:bg-[#FEF3C7]"
          >
            <RotateCcw className="size-3" />
            Вернуть всех
          </Button>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
