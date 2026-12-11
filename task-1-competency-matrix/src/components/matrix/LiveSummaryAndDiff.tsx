import { AlertTriangle, CheckCircle2, Info, RotateCcw, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { pluralRu } from "@/lib/utils";
import type { RbacView, WhatIfDiff } from "@/domain/analytics";
import type {
  Competency,
  CompetencyId,
  Employee,
  TriggerFilter,
} from "@/domain/schema";

interface LiveSummaryAndDiffProps {
  view: RbacView;
  employees: readonly Employee[];
  competencies: readonly Competency[];
  asOfDate: string;
  activeTrigger: TriggerFilter;
  whatIfDiff: WhatIfDiff | null;
  onRestoreEmployee: (employeeId: string) => void;
  onClearExclusions: () => void;
  onClearTrigger: () => void;
}

function formatRuDate(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}.${parts[1]}.${parts[0]}`;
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
  asOfDate,
  activeTrigger,
  whatIfDiff,
  onRestoreEmployee,
  onClearExclusions,
  onClearTrigger,
}: LiveSummaryAndDiffProps) {
  const employeeMap = new Map(employees.map((e) => [e.id, e]));
  const competencyMap = new Map(competencies.map((c) => [c.id, c]));

  if (view.roleMode === "employee") {
    const { viewerEmployee, personalSummary } = view;
    const aiTtlLabel = personalSummary.aiCalibrationStale
      ? "требуется перекалибровка AI (>180 дн.)"
      : "AI-калибровка актуальна";
    const stdTtlLabel = personalSummary.standardCalibrationStale
      ? "базовая (>365 дн.) просрочена"
      : "базовая (12 мес.) актуальна";

    return (
      <section
        aria-label="Персональная сводка"
        data-testid="live-summary"
        className="flex items-start gap-2.5 rounded-lg border border-[#E5E5E3] bg-white px-3 py-1.5 text-xs text-[#1D1D1B] sm:text-sm"
      >
        <Info className="mt-0.5 size-4 shrink-0 text-[#2C5985]" />
        <p className="min-w-0 flex-1 leading-snug">
          Личный кабинет:{" "}
          <span className="font-semibold">{viewerEmployee.name}</span> (
          {viewerEmployee.grade}) · {aiTtlLabel} · {stdTtlLabel} · Выявлено{" "}
          <span className="font-semibold">{personalSummary.teamFocusCount}</span>{" "}
          {pluralRu(
            personalSummary.teamFocusCount,
            "командный фокус",
            "командных фокуса",
            "командных фокусов"
          )}{" "}
          · Срез:{" "}
          <span className="font-semibold">{formatRuDate(asOfDate)}</span>
        </p>
      </section>
    );
  }

  const { evaluation } = view;
  const staleAiCount = evaluation.staleAiCalibrationEmployeeIds.length;
  const staleStdCount = evaluation.staleStandardCalibrationEmployeeIds.length;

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

  return (
    <div className="flex flex-col gap-1.5">
      <section
        aria-label="Статус и сводка по команде"
        data-testid="live-summary"
        className="flex items-start justify-between gap-3 rounded-lg border border-[#E5E5E3] bg-white px-3 py-1.5 text-xs text-[#1D1D1B] sm:text-sm"
      >
        {evaluation.activeCount === 0 ? (
          <div className="flex min-w-0 flex-1 items-start gap-2.5">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-[#B45309]" />
            <p className="min-w-0 flex-1 leading-snug">
              Все {employees.length}{" "}
              {pluralRu(
                employees.length,
                "аналитик исключен",
                "аналитика исключены",
                "аналитиков исключены"
              )}{" "}
              из расчета (режим моделирования). Верните хотя бы одного сотрудника
              для оценки командных рисков.
            </p>
          </div>
        ) : (
          <div className="flex min-w-0 flex-1 items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#2C5985]" />
            <p className="min-w-0 flex-1 leading-snug text-[#4A4A46]">
              Активно:{" "}
              <strong className="text-[#1D1D1B]">
                {evaluation.activeCount} из {employees.length}
              </strong>{" "}
              {pluralRu(
                evaluation.activeCount,
                "аналитик",
                "аналитика",
                "аналитиков"
              )}
              <span className="mx-2 text-[#C7C7C2]">|</span>
              Просрочена AI-калибровка (&gt;180 дн.):{" "}
              <strong
                className={
                  staleAiCount > 0 ? "text-[#78350F]" : "text-[#1D1D1B]"
                }
              >
                {staleAiCount}{" "}
                {pluralRu(staleAiCount, "человек", "человека", "человек")}
              </strong>
              <span className="mx-2 text-[#C7C7C2]">|</span>
              Базовая (&gt;365 дн.):{" "}
              <strong
                className={
                  staleStdCount > 0 ? "text-[#78350F]" : "text-[#1D1D1B]"
                }
              >
                {staleStdCount}{" "}
                {pluralRu(staleStdCount, "человек", "человека", "человек")}
              </strong>
              <span className="mx-2 text-[#C7C7C2]">|</span>
              Срез:{" "}
              <strong className="text-[#1D1D1B]">
                {formatRuDate(asOfDate)}
              </strong>
            </p>
          </div>
        )}

        {activeTrigger !== "none" && (
          <button
            type="button"
            onClick={onClearTrigger}
            className="shrink-0 text-xs font-medium text-[#2C5985] underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-[#2C5985] focus-visible:ring-offset-2"
          >
            Снять фильтр триггера
          </button>
        )}
      </section>

      {hasExclusions && (
        <section
          aria-label="Дельта моделирования What-If Diff"
          data-testid="what-if-diff-banner"
          className="flex flex-col gap-1.5 rounded-lg border border-[#D97706] bg-[#FFFBEB] px-3 py-1.5 text-xs text-[#1D1D1B] sm:flex-row sm:items-center sm:justify-between sm:text-sm"
        >
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge className="border border-[#D97706] bg-[#FEF3C7] text-[#78350F] hover:bg-[#FEF3C7]">
                What-If Diff
              </Badge>
              <span className="text-xs font-medium">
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
                  className="inline-flex items-center gap-1 rounded border border-[#D97706] bg-white px-1.5 py-0.5 text-[11px] font-medium text-[#78350F] transition-colors hover:bg-[#FEF3C7] focus-visible:ring-2 focus-visible:ring-[#2C5985]"
                >
                  <X className="size-3" />
                  Вернуть: {item.label}
                </button>
              ))}
            </div>

            {whatIfDiff.activeCount === 0 ? (
              <p className="text-xs text-[#4A4A46]">
                Нет активных сотрудников в расчете - командные триггеры
                приостановлены
              </p>
            ) : (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#4A4A46]">
                <span>
                  Новых Bus Factor &lt;= 1:{" "}
                  <strong className="text-[#7F1D1D]">
                    +{whatIfDiff.newBusFactorCompetencyIds.length}
                  </strong>
                  {newBfNames.length > 0 ? ` (${newBfNames.join(", ")})` : ""}
                </span>
                {droppedZeroNames.length > 0 && (
                  <span>
                    Упали до 0 носителей:{" "}
                    <strong className="text-[#7F1D1D]">
                      {droppedZeroNames.join(", ")}
                    </strong>
                  </span>
                )}
                {changedNames.length > 0 && (
                  <span>
                    Изменили статус столбцы:{" "}
                    <strong className="text-[#1D1D1B]">
                      {changedNames.join(", ")}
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
            variant="outline"
            size="sm"
            data-testid="what-if-restore-btn"
            onClick={onClearExclusions}
            className="h-7 shrink-0 border-[#D97706] bg-white text-xs text-[#78350F] hover:bg-[#FEF3C7]"
          >
            <RotateCcw className="size-3" />
            Вернуть всех в расчет
          </Button>
        </section>
      )}
    </div>
  );
}
