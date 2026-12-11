import { useState } from "react";
import {
  AlertTriangle,
  Award,
  Calculator,
  ChevronDown,
  ChevronUp,
  Clock,
  Layers,
  ShieldAlert,
  TrendingUp,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn, pluralRu } from "@/lib/utils";
import { AnimatedCount } from "./AnimatedCount";
import type { RbacView } from "@/domain/analytics";
import type { Employee, TriggerFilter } from "@/domain/schema";

interface TriggerKpiStripProps {
  view: RbacView;
  employees: readonly Employee[];
  asOfDate: string;
  activeTrigger: TriggerFilter;
  onToggleTrigger: (trigger: Exclude<TriggerFilter, "none">) => void;
}

function formatRuDate(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}.${parts[1]}.${parts[0]}`;
}

export function TriggerKpiStrip({
  view,
  employees,
  asOfDate: _asOfDate,
  activeTrigger,
  onToggleTrigger,
}: TriggerKpiStripProps) {
  const [openFormulas, setOpenFormulas] = useState<
    Record<Exclude<TriggerFilter, "none">, boolean>
  >({
    bus_factor: false,
    critical_core_gap: false,
    systemic_failure: false,
    potential_calibration: false,
  });

  const toggleFormula = (key: Exclude<TriggerFilter, "none">) => {
    setOpenFormulas((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  if (view.roleMode === "employee") {
    const { personalSummary, viewerEmployee } = view;
    return (
      <section aria-label="Персональные KPI сотрудника">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex flex-col justify-between gap-1.5 rounded-lg border border-[#E5E5E3] bg-white p-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#4A4A46]">
                Обязательное Ядро
              </span>
              <Layers className="size-4 text-[#2C5985]" />
            </div>
            <div className="text-xl font-semibold tracking-tight text-[#1D1D1B]">
              <AnimatedCount value={personalSummary.coreClosedCount} /> из{" "}
              {personalSummary.coreTotalCount} закрыто
            </div>
            <p className="text-xs text-[#4A4A46]">
              Фундаментальные компетенции текущего грейда ({viewerEmployee.grade})
            </p>
          </div>

          <div className="flex flex-col justify-between gap-1.5 rounded-lg border border-[#E5E5E3] bg-white p-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#4A4A46]">
                Критические разрывы Ядра
              </span>
              <AlertTriangle
                className={cn(
                  "size-4",
                  personalSummary.criticalGapCount > 0
                    ? "text-[#B91C1C]"
                    : "text-[#2C5985]"
                )}
              />
            </div>
            <div className="flex items-baseline gap-2">
              <AnimatedCount
                value={personalSummary.criticalGapCount}
                className="text-xl font-semibold tracking-tight text-[#1D1D1B]"
              />
              <span className="text-xs text-[#4A4A46]">
                {pluralRu(
                  personalSummary.criticalGapCount,
                  "разрыв",
                  "разрыва",
                  "разрывов"
                )}
              </span>
            </div>
            <p className="text-xs text-[#4A4A46]">
              Компетенции Ядра с отставанием Gap &gt;= 2 (приоритет для 1-on-1)
            </p>
          </div>

          <div className="flex flex-col justify-between gap-1.5 rounded-lg border border-[#E5E5E3] bg-white p-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#4A4A46]">
                Статус AI-калибровки (6 мес.)
              </span>
              <Clock
                className={cn(
                  "size-4",
                  personalSummary.aiCalibrationStale
                    ? "text-[#B45309]"
                    : "text-[#2C5985]"
                )}
              />
            </div>
            <div>
              {personalSummary.aiCalibrationStale ? (
                <Badge className="border border-[#D97706] bg-[#FEF3C7] text-xs font-semibold text-[#78350F] hover:bg-[#FEF3C7]">
                  Перекалибровка AI &gt;180 дн.
                </Badge>
              ) : (
                <Badge className="border border-[#B0CCE9] bg-[#E8EFF7] text-xs font-semibold text-[#132B4A] hover:bg-[#E8EFF7]">
                  Актуальна
                </Badge>
              )}
            </div>
            <div className="flex flex-col gap-0.5 text-xs text-[#4A4A46]">
              <p>
                Базовая (12 мес.):{" "}
                <span
                  className={cn(
                    "font-medium",
                    personalSummary.standardCalibrationStale
                      ? "text-[#78350F]"
                      : "text-[#1D1D1B]"
                  )}
                >
                  {personalSummary.standardCalibrationStale
                    ? "Просрочена >365 дн."
                    : "Актуальна"}
                </span>
              </p>
              <p>
                Последняя калибровка:{" "}
                {formatRuDate(viewerEmployee.lastCalibrationDate)}
              </p>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-1.5 rounded-lg border border-[#E5E5E3] bg-white p-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#4A4A46]">
                Командные фокусы (обезличенно)
              </span>
              <Award className="size-4 text-[#2C5985]" />
            </div>
            <div className="flex items-baseline gap-2">
              <AnimatedCount
                value={personalSummary.teamFocusCount}
                className="text-xl font-semibold tracking-tight text-[#1D1D1B]"
              />
              <span className="text-xs text-[#4A4A46]">
                {pluralRu(
                  personalSummary.teamFocusCount,
                  "фокус",
                  "фокуса",
                  "фокусов"
                )}
              </span>
            </div>
            <p className="text-xs text-[#4A4A46]">
              Компетенции для общего обучения без раскрытия оценок коллег
            </p>
          </div>
        </div>
      </section>
    );
  }

  const { evaluation } = view;
  const empNameById = new Map(employees.map((e) => [e.id, e.name]));

  // Strictly check stat.staleCarrierEmployeeIds on bfItems only (180d for AI competencies, 365d for others)
  const staleCarriersOnBusFactor = evaluation.triggers.busFactor.items.flatMap(
    (item) => {
      const stat = evaluation.competencyStats[item.competencyId];
      return stat.staleCarrierEmployeeIds.map(
        (id) => `${empNameById.get(id) ?? id} (${item.competencyName})`
      );
    }
  );
  const hasBusFactorStaleWarning = staleCarriersOnBusFactor.length > 0;

  const bfItems = evaluation.triggers.busFactor.items;
  const criticalItems = evaluation.triggers.criticalCoreGap.items;
  const systemicItems = evaluation.triggers.systemicFailure.items;
  const potentialItems = evaluation.triggers.potentialCalibration.items;
  const blockedStaleItems =
    evaluation.triggers.potentialCalibration.blockedStaleItems;

  return (
    <section aria-label="KPI и триггеры руководителя">
      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 xl:grid-cols-4">
        {/* Card 1: Bus Factor <= 1 */}
        <div
          data-testid="trigger-card-bus_factor"
          onClick={() => onToggleTrigger("bus_factor")}
          className={cn(
            "flex cursor-pointer flex-col justify-between gap-1.5 rounded-lg border bg-white p-2.5 transition-colors",
            activeTrigger === "bus_factor"
              ? "border-[#2C5985] ring-1 ring-[#2C5985]"
              : "border-[#E5E5E3] hover:border-[#C7C7C2]"
          )}
        >
          <div className="flex flex-col gap-1">
            <div className="flex items-start justify-between gap-2">
              <button
                type="button"
                data-testid="trigger-filter-bus_factor"
                aria-pressed={activeTrigger === "bus_factor"}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleTrigger("bus_factor");
                }}
                className="flex flex-1 flex-col items-start gap-0.5 rounded text-left focus-visible:ring-2 focus-visible:ring-[#2C5985] focus-visible:ring-offset-2"
              >
                <span className="flex items-center gap-1.5 whitespace-nowrap text-xs font-medium text-[#4A4A46]">
                  <ShieldAlert className="size-3.5 shrink-0 text-[#7F1D1D]" />
                  Bus Factor &lt;= 1
                </span>
                <span className="flex items-baseline gap-2">
                  <AnimatedCount
                    value={bfItems.length}
                    className={cn(
                      "text-xl font-semibold tracking-tight",
                      bfItems.length > 0 ? "text-[#7F1D1D]" : "text-[#1D1D1B]"
                    )}
                  />
                  <span className="text-xs text-[#4A4A46]">
                    {pluralRu(
                      bfItems.length,
                      "компетенция",
                      "компетенции",
                      "компетенций"
                    )}
                  </span>
                </span>
              </button>

              <Button
                type="button"
                variant="ghost"
                size="xs"
                data-testid="formula-toggle-bus_factor"
                aria-expanded={openFormulas.bus_factor}
                onClick={(e) => {
                  e.stopPropagation();
                  toggleFormula("bus_factor");
                }}
                className="h-6 shrink-0 px-1.5 text-[11px] text-[#4A4A46] hover:bg-[#F7F7F6] hover:text-[#1D1D1B] focus-visible:ring-2 focus-visible:ring-[#2C5985] focus-visible:ring-offset-2"
              >
                <Calculator className="size-3" />
                Формула
                {openFormulas.bus_factor ? (
                  <ChevronUp className="size-3" />
                ) : (
                  <ChevronDown className="size-3" />
                )}
              </Button>
            </div>

            <p className="text-xs text-[#4A4A46]">
              {bfItems.length > 0
                ? bfItems
                    .map((i) => `${i.competencyName} (${i.carriersCount})`)
                    .join("; ")
                : evaluation.activeCount === 0
                  ? "Нет активных сотрудников в расчете"
                  : "Все компетенции закрыты 2+ носителями 3+"}
            </p>

            {hasBusFactorStaleWarning && (
              <div
                data-testid="bus-factor-stale-warning"
                className="rounded border border-[#D97706] bg-[#FFFBEB] px-2 py-1 text-[11px] leading-snug text-[#78350F]"
              >
                <strong>Внимание (просрочен TTL носителя):</strong> у носителя
                зоны риска {staleCarriersOnBusFactor.join(", ")} истек срок
                актуальности калибровки.
              </div>
            )}
          </div>

          {openFormulas.bus_factor && (
            <div
              data-testid="formula-body-bus_factor"
              onClick={(e) => e.stopPropagation()}
              className="rounded border border-[#E5E5E3] bg-[#F7F7F6] p-2 text-[11px] leading-relaxed text-[#1D1D1B]"
            >
              <div className="font-mono text-[10px] text-[#4A4A46]">
                carriers(c) = |{"{ e in A : оценка >= 3 }"}| &lt;= 1
              </div>
              <div className="mt-1">
                {evaluation.activeCount === 0 ? (
                  "В расчете 0 активных сотрудников - оценка Bus Factor не применима."
                ) : (
                  <>
                    Активный состав: {evaluation.activeCount}.{" "}
                    {bfItems.length > 0
                      ? bfItems
                          .map((item) => {
                            const stat =
                              evaluation.competencyStats[item.competencyId];
                            const names = stat.carrierEmployeeIds
                              .map((id) => empNameById.get(id) ?? id)
                              .join(", ");
                            return `${item.competencyName}: ${item.carriersCount} ${pluralRu(item.carriersCount, "носитель", "носителя", "носителей")} (${names || "нет"})`;
                          })
                          .join("; ")
                      : "Компетенций с 0 или 1 носителем нет."}
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Card 2: Critical Core Gap >= 2 */}
        <div
          data-testid="trigger-card-critical_core_gap"
          onClick={() => onToggleTrigger("critical_core_gap")}
          className={cn(
            "flex cursor-pointer flex-col justify-between gap-1.5 rounded-lg border bg-white p-2.5 transition-colors",
            activeTrigger === "critical_core_gap"
              ? "border-[#2C5985] ring-1 ring-[#2C5985]"
              : "border-[#E5E5E3] hover:border-[#C7C7C2]"
          )}
        >
          <div className="flex flex-col gap-1">
            <div className="flex items-start justify-between gap-2">
              <button
                type="button"
                data-testid="trigger-filter-critical_core_gap"
                aria-pressed={activeTrigger === "critical_core_gap"}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleTrigger("critical_core_gap");
                }}
                className="flex flex-1 flex-col items-start gap-0.5 rounded text-left focus-visible:ring-2 focus-visible:ring-[#2C5985] focus-visible:ring-offset-2"
              >
                <span className="flex items-center gap-1.5 whitespace-nowrap text-xs font-medium text-[#4A4A46]">
                  <AlertTriangle className="size-3.5 shrink-0 text-[#B45309]" />
                  Разрывы Gap &gt;= 2 (Ядро)
                </span>
                <span className="flex items-baseline gap-2">
                  <AnimatedCount
                    value={evaluation.triggers.criticalCoreGap.count}
                    className="text-xl font-semibold tracking-tight text-[#1D1D1B]"
                  />
                  <span className="text-xs text-[#4A4A46]">
                    у{" "}
                    {
                      evaluation.triggers.criticalCoreGap.affectedEmployeeIds
                        .length
                    }{" "}
                    чел.
                  </span>
                </span>
              </button>

              <Button
                type="button"
                variant="ghost"
                size="xs"
                data-testid="formula-toggle-critical_core_gap"
                aria-expanded={openFormulas.critical_core_gap}
                onClick={(e) => {
                  e.stopPropagation();
                  toggleFormula("critical_core_gap");
                }}
                className="h-6 shrink-0 px-1.5 text-[11px] text-[#4A4A46] hover:bg-[#F7F7F6] hover:text-[#1D1D1B] focus-visible:ring-2 focus-visible:ring-[#2C5985] focus-visible:ring-offset-2"
              >
                <Calculator className="size-3" />
                Формула
                {openFormulas.critical_core_gap ? (
                  <ChevronUp className="size-3" />
                ) : (
                  <ChevronDown className="size-3" />
                )}
              </Button>
            </div>

            <p className="text-xs text-[#4A4A46]">
              {criticalItems.length > 0
                ? Array.from(
                    new Set(criticalItems.map((i) => i.employeeName))
                  ).join(", ")
                : evaluation.activeCount === 0
                  ? "Нет активных сотрудников в расчете"
                  : "Критических разрывов по компетенциям Ядра нет"}
            </p>
          </div>

          {openFormulas.critical_core_gap && (
            <div
              data-testid="formula-body-critical_core_gap"
              onClick={(e) => e.stopPropagation()}
              className="rounded border border-[#E5E5E3] bg-[#F7F7F6] p-2 text-[11px] leading-relaxed text-[#1D1D1B]"
            >
              <div className="font-mono text-[10px] text-[#4A4A46]">
                c из Ядра: цель(грейд, c) - факт[c] &gt;= 2
              </div>
              <div className="mt-1">
                {evaluation.activeCount === 0 ? (
                  "В расчете 0 активных сотрудников."
                ) : (
                  <>
                    Найдено {criticalItems.length}{" "}
                    {pluralRu(
                      criticalItems.length,
                      "разрыв",
                      "разрыва",
                      "разрывов"
                    )}
                    :{" "}
                    {criticalItems.length > 0
                      ? criticalItems
                          .map(
                            (i) =>
                              `${i.employeeName} (${i.competencyName}: ${i.score} при цели ${i.target}, разрыв ${i.gap})`
                          )
                          .join("; ")
                      : "критических разрывов нет."}
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Card 3: Systemic Failure */}
        <div
          data-testid="trigger-card-systemic_failure"
          onClick={() => onToggleTrigger("systemic_failure")}
          className={cn(
            "flex cursor-pointer flex-col justify-between gap-1.5 rounded-lg border bg-white p-2.5 transition-colors",
            activeTrigger === "systemic_failure"
              ? "border-[#2C5985] ring-1 ring-[#2C5985]"
              : "border-[#E5E5E3] hover:border-[#C7C7C2]"
          )}
        >
          <div className="flex flex-col gap-1">
            <div className="flex items-start justify-between gap-2">
              <button
                type="button"
                data-testid="trigger-filter-systemic_failure"
                aria-pressed={activeTrigger === "systemic_failure"}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleTrigger("systemic_failure");
                }}
                className="flex flex-1 flex-col items-start gap-0.5 rounded text-left focus-visible:ring-2 focus-visible:ring-[#2C5985] focus-visible:ring-offset-2"
              >
                <span className="flex items-center gap-1.5 whitespace-nowrap text-xs font-medium text-[#4A4A46]">
                  <Layers className="size-3.5 shrink-0 text-[#2C5985]" />
                  Системный провал команды
                </span>
                <span className="flex items-baseline gap-2">
                  <AnimatedCount
                    value={systemicItems.length}
                    className="text-xl font-semibold tracking-tight text-[#1D1D1B]"
                  />
                  <span className="text-xs text-[#4A4A46]">
                    {evaluation.triggers.systemicFailure.applicable
                      ? `порог >= ${evaluation.triggers.systemicFailure.threshold} из ${evaluation.activeCount}`
                      : "нужно >= 3 чел."}
                  </span>
                </span>
              </button>

              <Button
                type="button"
                variant="ghost"
                size="xs"
                data-testid="formula-toggle-systemic_failure"
                aria-expanded={openFormulas.systemic_failure}
                onClick={(e) => {
                  e.stopPropagation();
                  toggleFormula("systemic_failure");
                }}
                className="h-6 shrink-0 px-1.5 text-[11px] text-[#4A4A46] hover:bg-[#F7F7F6] hover:text-[#1D1D1B] focus-visible:ring-2 focus-visible:ring-[#2C5985] focus-visible:ring-offset-2"
              >
                <Calculator className="size-3" />
                Формула
                {openFormulas.systemic_failure ? (
                  <ChevronUp className="size-3" />
                ) : (
                  <ChevronDown className="size-3" />
                )}
              </Button>
            </div>

            <p className="text-xs text-[#4A4A46]">
              {!evaluation.triggers.systemicFailure.applicable
                ? "Для оценки системного провала нужно минимум 3 активных сотрудника"
                : systemicItems.length > 0
                  ? systemicItems
                      .map(
                        (i) =>
                          `${i.competencyName} (${i.underTargetCount} из ${i.activeCount} ниже цели)`
                      )
                      .join("; ")
                  : "Системных провалов Ядра нет"}
            </p>
          </div>

          {openFormulas.systemic_failure && (
            <div
              data-testid="formula-body-systemic_failure"
              onClick={(e) => e.stopPropagation()}
              className="rounded border border-[#E5E5E3] bg-[#F7F7F6] p-2 text-[11px] leading-relaxed text-[#1D1D1B]"
            >
              <div className="font-mono text-[10px] text-[#4A4A46]">
                c из Ядра: нижеЦели(c) &gt;= ceil(|A| / 2), при |A| &gt;= 3
              </div>
              <div className="mt-1">
                {!evaluation.triggers.systemicFailure.applicable ? (
                  `Активный состав |A| = ${evaluation.activeCount}. Правило не применяется при |A| < 3.`
                ) : (
                  <>
                    Порог = ceil({evaluation.activeCount} / 2) ={" "}
                    {evaluation.triggers.systemicFailure.threshold}.{" "}
                    {systemicItems.length > 0
                      ? systemicItems
                          .map((i) => {
                            const names = evaluation.competencyStats[
                              i.competencyId
                            ].underTargetEmployeeIds
                              .map((id) => empNameById.get(id) ?? id)
                              .join(", ");
                            return `${i.competencyName}: ${i.underTargetCount} из ${i.activeCount} (${names})`;
                          })
                          .join("; ")
                      : "Порог не превышен."}
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Card 4: Potential Calibration (manager-only) + mandatory C&B footnote */}
        <div
          data-testid="trigger-card-potential_calibration"
          onClick={() => onToggleTrigger("potential_calibration")}
          className={cn(
            "flex cursor-pointer flex-col justify-between gap-1.5 rounded-lg border bg-white p-2.5 transition-colors",
            activeTrigger === "potential_calibration"
              ? "border-[#2C5985] ring-1 ring-[#2C5985]"
              : "border-[#E5E5E3] hover:border-[#C7C7C2]"
          )}
        >
          <div className="flex flex-col gap-1">
            <div className="flex items-start justify-between gap-2">
              <button
                type="button"
                data-testid="trigger-filter-potential_calibration"
                aria-pressed={activeTrigger === "potential_calibration"}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleTrigger("potential_calibration");
                }}
                className="flex flex-1 flex-col items-start gap-0.5 rounded text-left focus-visible:ring-2 focus-visible:ring-[#2C5985] focus-visible:ring-offset-2"
              >
                <span className="flex items-center gap-1.5 whitespace-nowrap text-xs font-medium text-[#4A4A46]">
                  <TrendingUp className="size-3.5 shrink-0 text-[#1E3A5F]" />
                  Калибровка потенциала
                </span>
                <span className="flex items-baseline gap-2">
                  <AnimatedCount
                    value={potentialItems.length}
                    className="text-xl font-semibold tracking-tight text-[#1D1D1B]"
                  />
                  <span className="text-xs text-[#4A4A46]">
                    {pluralRu(
                      potentialItems.length,
                      "кандидат",
                      "кандидата",
                      "кандидатов"
                    )}
                  </span>
                </span>
              </button>

              <Button
                type="button"
                variant="ghost"
                size="xs"
                data-testid="formula-toggle-potential_calibration"
                aria-expanded={openFormulas.potential_calibration}
                onClick={(e) => {
                  e.stopPropagation();
                  toggleFormula("potential_calibration");
                }}
                className="h-6 shrink-0 px-1.5 text-[11px] text-[#4A4A46] hover:bg-[#F7F7F6] hover:text-[#1D1D1B] focus-visible:ring-2 focus-visible:ring-[#2C5985] focus-visible:ring-offset-2"
              >
                <Calculator className="size-3" />
                Формула
                {openFormulas.potential_calibration ? (
                  <ChevronUp className="size-3" />
                ) : (
                  <ChevronDown className="size-3" />
                )}
              </Button>
            </div>

            <p className="text-xs text-[#4A4A46]">
              {potentialItems.length > 0
                ? potentialItems
                    .map(
                      (i) =>
                        `${i.employeeName} (${i.currentGrade} -> ${i.nextGrade})`
                    )
                    .join("; ")
                : evaluation.activeCount === 0
                  ? "Нет активных сотрудников в расчете"
                  : "Кандидатов с закрытым Ядром и актуальным TTL нет"}
            </p>

            {blockedStaleItems.length > 0 && (
              <p className="text-[11px] font-medium text-[#78350F]">
                Заблокировано из-за просрочки TTL:{" "}
                {blockedStaleItems.map((i) => i.employeeName).join(", ")}
              </p>
            )}

            <p
              data-testid="potential-cb-footnote"
              className="rounded border border-[#E5E5E3] bg-[#F7F7F6] px-2 py-1 text-[11px] leading-snug text-[#4A4A46]"
            >
              Только повод для калибровочной комиссии; не дает автоматического
              повышения без бизнес-результата и бюджета ФОТ.
            </p>
          </div>

          {openFormulas.potential_calibration && (
            <div
              data-testid="formula-body-potential_calibration"
              onClick={(e) => e.stopPropagation()}
              className="rounded border border-[#E5E5E3] bg-[#F7F7F6] p-2 text-[11px] leading-relaxed text-[#1D1D1B]"
            >
              <div className="font-mono text-[10px] text-[#4A4A46]">
                Ядро 10/10 + &gt;=5/10 (Mid-&gt;Sen) или &gt;=3/5 (Sen-&gt;Lead)
                + актуальный TTL
              </div>
              <div className="mt-1">
                {evaluation.activeCount === 0 ? (
                  "В расчете 0 активных сотрудников."
                ) : (
                  <>
                    <div>
                      Допущено ({potentialItems.length}):{" "}
                      {potentialItems.length > 0
                        ? potentialItems
                            .map(
                              (i) =>
                                `${i.employeeName} (${i.currentGrade} -> ${i.nextGrade}: Ядро ${i.coreClosedCount}/10, превышено ${i.exceededCoreCompetencyIds.length} растущих компетенций, TTL актуален)`
                            )
                            .join("; ")
                        : `0 ${pluralRu(0, "кандидат", "кандидата", "кандидатов")}.`}
                    </div>
                    <div className="mt-0.5 text-[#78350F]">
                      Заблокировано по TTL ({blockedStaleItems.length}):{" "}
                      {blockedStaleItems.length > 0
                        ? blockedStaleItems
                            .map(
                              (i) =>
                                `${i.employeeName} (${i.currentGrade} -> ${i.nextGrade})`
                            )
                            .join(", ")
                        : `0 ${pluralRu(0, "кандидат", "кандидата", "кандидатов")}.`}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
