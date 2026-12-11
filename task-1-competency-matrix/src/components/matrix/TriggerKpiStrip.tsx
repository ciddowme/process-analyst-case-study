import { Info, ShieldAlert } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn, pluralRu } from "@/lib/utils";
import { AnimatedCount } from "./AnimatedCount";
import type { RbacView } from "@/domain/analytics";
import type { Competency, Employee, TriggerFilter } from "@/domain/schema";

interface TriggerKpiStripProps {
  view: RbacView;
  employees: readonly Employee[];
  competencies: readonly Competency[];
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
  competencies,
  asOfDate: _asOfDate,
  activeTrigger,
  onToggleTrigger,
}: TriggerKpiStripProps) {
  if (view.roleMode === "employee") {
    const { personalSummary, viewerEmployee } = view;
    return (
      <section
        aria-label="Персональные KPI сотрудника"
        className="border-b border-[#EAEAEA] bg-white"
      >
        <div className="grid grid-cols-1 divide-y divide-[#EAEAEA] sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
          <div className="flex flex-col justify-between gap-1.5 py-3 pr-4">
            <span className="text-xs font-medium text-[#4B5563]">
              Обязательное Ядро
            </span>
            <div className="flex items-baseline gap-1.5 tabular-nums">
              <span className="text-2xl font-semibold tracking-tight text-[#111827]">
                <AnimatedCount value={personalSummary.coreClosedCount} />
              </span>
              <span className="text-xs text-[#4B5563]">
                из {personalSummary.coreTotalCount} закрыто
              </span>
            </div>
            <p className="text-[13px] text-[#374151]">
              Компетенции грейда {viewerEmployee.grade}
            </p>
          </div>

          <div className="flex flex-col justify-between gap-1.5 py-3 sm:pl-4 lg:px-4">
            <span className="text-xs font-medium text-[#4B5563]">
              Критические разрывы Ядра
            </span>
            <div className="flex items-baseline gap-1.5 tabular-nums">
              <AnimatedCount
                value={personalSummary.criticalGapCount}
                className={cn(
                  "text-2xl font-semibold tracking-tight",
                  personalSummary.criticalGapCount > 0
                    ? "text-[#B91C1C]"
                    : "text-[#111827]"
                )}
              />
              <span className="text-xs text-[#4B5563]">
                {pluralRu(
                  personalSummary.criticalGapCount,
                  "разрыв",
                  "разрыва",
                  "разрывов"
                )}
              </span>
            </div>
            <p className="text-[13px] text-[#374151]">
              Отставание от цели 2+ ступени (фокус 1-on-1)
            </p>
          </div>

          <div className="flex flex-col justify-between gap-1.5 py-3 lg:px-4">
            <span className="text-xs font-medium text-[#4B5563]">
              Калибровка AI (6 мес.)
            </span>
            <div className="flex items-baseline gap-2 tabular-nums">
              <span
                className={cn(
                  "text-2xl font-semibold tracking-tight",
                  personalSummary.aiCalibrationStale
                    ? "text-[#B45309]"
                    : "text-[#111827]"
                )}
              >
                {personalSummary.aiCalibrationStale
                  ? "Обновить >180 дн."
                  : "Актуальна"}
              </span>
            </div>
            <p className="text-xs text-[#4B5563] tabular-nums">
              Базовая (12 мес.):{" "}
              <span
                className={
                  personalSummary.standardCalibrationStale
                    ? "font-medium text-[#B91C1C]"
                    : "text-[#111827]"
                }
              >
                {personalSummary.standardCalibrationStale
                  ? "просрочена"
                  : "актуальна"}
              </span>{" "}
              · {formatRuDate(viewerEmployee.lastCalibrationDate)}
            </p>
          </div>

          <div className="flex flex-col justify-between gap-1.5 py-3 sm:pl-4">
            <span className="text-xs font-medium text-[#4B5563]">
              Командные фокусы
            </span>
            <div className="flex items-baseline gap-1.5 tabular-nums">
              <AnimatedCount
                value={personalSummary.teamFocusCount}
                className="text-2xl font-semibold tracking-tight text-[#111827]"
              />
              <span className="text-xs text-[#4B5563]">
                {pluralRu(
                  personalSummary.teamFocusCount,
                  "фокус",
                  "фокуса",
                  "фокусов"
                )}
              </span>
            </div>
            <p className="text-[13px] text-[#374151]">
              Обезличенные темы обучения
            </p>
          </div>
        </div>
      </section>
    );
  }

  const { evaluation } = view;
  const empNameById = new Map(employees.map((e) => [e.id, e.name]));
  const shortNameByCompId = new Map(
    competencies.map((c) => [c.id, c.shortName])
  );

  const staleCarriersOnBusFactor = evaluation.triggers.busFactor.items.flatMap(
    (item) => {
      const stat = evaluation.competencyStats[item.competencyId];
      const label =
        shortNameByCompId.get(item.competencyId) ?? item.competencyName;
      return stat.staleCarrierEmployeeIds.map(
        (id) => `${empNameById.get(id) ?? id} (${label})`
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
    <section
      aria-label="KPI и триггеры руководителя"
      className="border-b border-[#EAEAEA] bg-white"
    >
      <div className="grid grid-cols-1 divide-y divide-[#EAEAEA] md:grid-cols-2 md:divide-y-0 xl:grid-cols-4 xl:divide-x">
        {/* Column 1: Bus Factor <= 1 */}
        <div
          data-testid="trigger-card-bus_factor"
          onClick={() => onToggleTrigger("bus_factor")}
          className={cn(
            "relative flex cursor-pointer flex-col justify-between gap-1.5 py-3 pr-4 transition-colors duration-150",
            activeTrigger === "bus_factor"
              ? "bg-[#FAFAFA]"
              : "hover:bg-[#FAFAFA]/70"
          )}
        >
          {activeTrigger === "bus_factor" && (
            <span
              aria-hidden="true"
              className="absolute inset-x-0 top-0 h-[2px] bg-[#111827]"
            />
          )}

          <div className="flex items-start justify-between gap-2">
            <button
              type="button"
              data-testid="trigger-filter-bus_factor"
              aria-pressed={activeTrigger === "bus_factor"}
              onClick={(e) => {
                e.stopPropagation();
                onToggleTrigger("bus_factor");
              }}
              className="flex flex-1 flex-col items-start gap-1 text-left focus-visible:outline-none"
            >
              <span className="flex min-h-[20px] items-center gap-1.5 text-xs font-medium text-[#6B7280]">
                <ShieldAlert className="size-3.5 shrink-0 text-[#B91C1C]" />
                Bus Factor ≤ 1
              </span>
              <span className="flex items-baseline gap-1.5 tabular-nums">
                <AnimatedCount
                  value={bfItems.length}
                  className={cn(
                    "text-2xl font-semibold tracking-tight",
                    bfItems.length > 0 ? "text-[#B91C1C]" : "text-[#111827]"
                  )}
                />
                <span className="text-xs text-[#6B7280]">
                  {pluralRu(
                    bfItems.length,
                    "компетенция",
                    "компетенции",
                    "компетенций"
                  )}
                </span>
              </span>
            </button>

            <Popover>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  data-testid="formula-toggle-bus_factor"
                  aria-label="Формула триггера Bus Factor"
                  onClick={(e) => e.stopPropagation()}
                  className="-mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-md text-[#6B7280] transition-colors hover:bg-[#F3F4F6] hover:text-[#111827]"
                >
                  <Info className="size-3.5" />
                </button>
              </PopoverTrigger>
              <PopoverContent
                align="end"
                data-testid="formula-body-bus_factor"
                onClick={(e) => e.stopPropagation()}
                className="w-80 text-xs leading-relaxed"
              >
                <div className="font-semibold text-[#111827]">
                  Триггер Bus Factor ≤ 1
                </div>
                <p className="mt-1 text-[#4B5563]">
                  Показывает навыки, где в активном составе остался 0 или 1
                  человек с высоким уровнем (3 или 4): при их отпуске или уходе
                  компетенция проседает.
                </p>
                <div className="mt-1.5 rounded bg-[#F4F4F5] px-2 py-1 font-mono text-[11px] text-[#374151]">
                  carriers(c) = |{"{ e in A : оценка >= 3 }"}| &lt;= 1
                </div>
                <p className="mt-2 text-[#4B5563]">
                  {evaluation.activeCount === 0
                    ? "В расчете 0 активных сотрудников - оценка Bus Factor не применима."
                    : `Активный состав: ${evaluation.activeCount}. ${
                        bfItems.length > 0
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
                          : "Компетенций с 0 или 1 носителем нет."
                      }`}
                </p>
              </PopoverContent>
            </Popover>
          </div>

          <div className="flex flex-col gap-1">
            <p className="line-clamp-2 text-[13px] leading-snug text-[#374151]">
              {bfItems.length > 0
                ? bfItems
                    .map(
                      (i) =>
                        `${shortNameByCompId.get(i.competencyId) ?? i.competencyName} (${i.carriersCount})`
                    )
                    .join(" · ")
                : evaluation.activeCount === 0
                  ? "Нет активных сотрудников"
                  : "Все компетенции закрыты 2+ носителями"}
            </p>
            {hasBusFactorStaleWarning && (
              <p
                data-testid="bus-factor-stale-warning"
                className="text-xs font-medium text-[#B45309]"
              >
                Истек TTL носителя: {staleCarriersOnBusFactor.join(", ")}
              </p>
            )}
          </div>
        </div>

        {/* Column 2: Critical Core Gap >= 2 */}
        <div
          data-testid="trigger-card-critical_core_gap"
          onClick={() => onToggleTrigger("critical_core_gap")}
          className={cn(
            "relative flex cursor-pointer flex-col justify-between gap-1.5 py-3 xl:px-4 transition-colors duration-150",
            activeTrigger === "critical_core_gap"
              ? "bg-[#FAFAFA]"
              : "hover:bg-[#FAFAFA]/70"
          )}
        >
          {activeTrigger === "critical_core_gap" && (
            <span
              aria-hidden="true"
              className="absolute inset-x-0 top-0 h-[2px] bg-[#111827]"
            />
          )}

          <div className="flex items-start justify-between gap-2">
            <button
              type="button"
              data-testid="trigger-filter-critical_core_gap"
              aria-pressed={activeTrigger === "critical_core_gap"}
              onClick={(e) => {
                e.stopPropagation();
                onToggleTrigger("critical_core_gap");
              }}
              className="flex flex-1 flex-col items-start gap-1 text-left focus-visible:outline-none"
            >
              <span className="flex min-h-[20px] items-center text-xs font-medium text-[#6B7280]">
                Разрывы Ядра (2+ ступени)
              </span>
              <span className="flex items-baseline gap-1.5 tabular-nums">
                <AnimatedCount
                  value={evaluation.triggers.criticalCoreGap.count}
                  className="text-2xl font-semibold tracking-tight text-[#111827]"
                />
                <span className="text-xs text-[#6B7280]">
                  у{" "}
                  {
                    evaluation.triggers.criticalCoreGap.affectedEmployeeIds
                      .length
                  }{" "}
                  чел.
                </span>
              </span>
            </button>

            <Popover>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  data-testid="formula-toggle-critical_core_gap"
                  aria-label="Формула критических разрывов Ядра"
                  onClick={(e) => e.stopPropagation()}
                  className="-mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-md text-[#6B7280] transition-colors hover:bg-[#F3F4F6] hover:text-[#111827]"
                >
                  <Info className="size-3.5" />
                </button>
              </PopoverTrigger>
              <PopoverContent
                align="end"
                data-testid="formula-body-critical_core_gap"
                onClick={(e) => e.stopPropagation()}
                className="w-80 text-xs leading-relaxed"
              >
                <div className="font-semibold text-[#111827]">
                  Критические разрывы Ядра
                </div>
                <p className="mt-1 text-[#4B5563]">
                  Выделяет обязательные навыки грейда, где сотрудник отстает от
                  цели минимум на 2 балла - это главные темы для плана развития
                  на 1-on-1.
                </p>
                <div className="mt-1.5 rounded bg-[#F4F4F5] px-2 py-1 font-mono text-[11px] text-[#374151]">
                  c из Ядра: цель(грейд, c) - факт[c] &gt;= 2
                </div>
                <p className="mt-2 text-[#4B5563]">
                  {evaluation.activeCount === 0
                    ? "В расчете 0 активных сотрудников."
                    : `Найдено ${criticalItems.length} ${pluralRu(criticalItems.length, "разрыв", "разрыва", "разрывов")}: ${
                        criticalItems.length > 0
                          ? criticalItems
                              .map(
                                (i) =>
                                  `${i.employeeName} (${i.competencyName}: ${i.score} при цели ${i.target})`
                              )
                              .join("; ")
                          : "критических разрывов нет."
                      }`}
                </p>
              </PopoverContent>
            </Popover>
          </div>

          <p className="line-clamp-2 text-[13px] leading-snug text-[#374151]">
            {criticalItems.length > 0
              ? Array.from(
                  new Set(criticalItems.map((i) => i.employeeName))
                ).join(", ")
              : evaluation.activeCount === 0
                ? "Нет активных сотрудников"
                : "Критических разрывов Ядра нет"}
          </p>
        </div>

        {/* Column 3: Systemic Failure */}
        <div
          data-testid="trigger-card-systemic_failure"
          onClick={() => onToggleTrigger("systemic_failure")}
          className={cn(
            "relative flex cursor-pointer flex-col justify-between gap-1.5 py-3 xl:px-4 transition-colors duration-150",
            activeTrigger === "systemic_failure"
              ? "bg-[#FAFAFA]"
              : "hover:bg-[#FAFAFA]/70"
          )}
        >
          {activeTrigger === "systemic_failure" && (
            <span
              aria-hidden="true"
              className="absolute inset-x-0 top-0 h-[2px] bg-[#111827]"
            />
          )}

          <div className="flex items-start justify-between gap-2">
            <button
              type="button"
              data-testid="trigger-filter-systemic_failure"
              aria-pressed={activeTrigger === "systemic_failure"}
              onClick={(e) => {
                e.stopPropagation();
                onToggleTrigger("systemic_failure");
              }}
              className="flex flex-1 flex-col items-start gap-1 text-left focus-visible:outline-none"
            >
              <span className="flex min-h-[20px] items-center text-xs font-medium text-[#6B7280]">
                Системный провал команды
              </span>
              <span className="flex items-baseline gap-1.5 tabular-nums">
                <AnimatedCount
                  value={systemicItems.length}
                  className="text-2xl font-semibold tracking-tight text-[#111827]"
                />
                <span className="text-xs text-[#6B7280]">
                  {evaluation.triggers.systemicFailure.applicable
                    ? `порог ≥ ${evaluation.triggers.systemicFailure.threshold} из ${evaluation.activeCount}`
                    : "нужно ≥ 3 чел."}
                </span>
              </span>
            </button>

            <Popover>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  data-testid="formula-toggle-systemic_failure"
                  aria-label="Формула системного провала"
                  onClick={(e) => e.stopPropagation()}
                  className="-mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-md text-[#6B7280] transition-colors hover:bg-[#F3F4F6] hover:text-[#111827]"
                >
                  <Info className="size-3.5" />
                </button>
              </PopoverTrigger>
              <PopoverContent
                align="end"
                data-testid="formula-body-systemic_failure"
                onClick={(e) => e.stopPropagation()}
                className="w-80 text-xs leading-relaxed"
              >
                <div className="font-semibold text-[#111827]">
                  Системный провал Ядра
                </div>
                <p className="mt-1 text-[#4B5563]">
                  Срабатывает, когда не менее половины активной команды не
                  дотягивает до цели: это сигнал для общего обучения, а не вина
                  одного человека.
                </p>
                <div className="mt-1.5 rounded bg-[#F4F4F5] px-2 py-1 font-mono text-[11px] text-[#374151]">
                  нижеЦели(c) &gt;= не менее половины активных (от 3 чел.)
                </div>
                <p className="mt-2 text-[#4B5563]">
                  {!evaluation.triggers.systemicFailure.applicable
                    ? `Активный состав: ${evaluation.activeCount}. Правило не применяется при менее чем 3 сотрудниках.`
                    : `Порог: ${evaluation.triggers.systemicFailure.threshold} из ${evaluation.activeCount}. ${
                        systemicItems.length > 0
                          ? systemicItems
                              .map((i) => {
                                const names = evaluation.competencyStats[
                                  i.competencyId
                                ].underTargetEmployeeIds
                                  .map((id) => empNameById.get(id) ?? id)
                                  .join(", ");
                                return `${i.competencyName}: ${i.underTargetCount}/${i.activeCount} (${names})`;
                              })
                              .join("; ")
                          : "Порог не превышен."
                      }`}
                </p>
              </PopoverContent>
            </Popover>
          </div>

          <p className="line-clamp-2 text-[13px] leading-snug text-[#374151]">
            {!evaluation.triggers.systemicFailure.applicable
              ? "Минимум 3 активных сотрудника для оценки"
              : systemicItems.length > 0
                ? systemicItems
                    .map(
                      (i) =>
                        `${shortNameByCompId.get(i.competencyId) ?? i.competencyName} (${i.underTargetCount}/${i.activeCount})`
                    )
                    .join(" · ")
                : "Системных провалов Ядра нет"}
          </p>
        </div>

        {/* Column 4: Potential Calibration */}
        <div
          data-testid="trigger-card-potential_calibration"
          onClick={() => onToggleTrigger("potential_calibration")}
          className={cn(
            "relative flex cursor-pointer flex-col justify-between gap-1.5 py-3 xl:pl-4 transition-colors duration-150",
            activeTrigger === "potential_calibration"
              ? "bg-[#FAFAFA]"
              : "hover:bg-[#FAFAFA]/70"
          )}
        >
          {activeTrigger === "potential_calibration" && (
            <span
              aria-hidden="true"
              className="absolute inset-x-0 top-0 h-[2px] bg-[#111827]"
            />
          )}

          <div className="flex items-start justify-between gap-2">
            <button
              type="button"
              data-testid="trigger-filter-potential_calibration"
              aria-pressed={activeTrigger === "potential_calibration"}
              onClick={(e) => {
                e.stopPropagation();
                onToggleTrigger("potential_calibration");
              }}
              className="flex flex-1 flex-col items-start gap-1 text-left focus-visible:outline-none"
            >
              <span className="flex min-h-[20px] items-center text-xs font-medium text-[#6B7280]">
                Калибровка потенциала
              </span>
              <span className="flex items-baseline gap-1.5 tabular-nums">
                <AnimatedCount
                  value={potentialItems.length}
                  className="text-2xl font-semibold tracking-tight text-[#111827]"
                />
                <span className="text-xs text-[#6B7280]">
                  {pluralRu(
                    potentialItems.length,
                    "кандидат",
                    "кандидата",
                    "кандидатов"
                  )}
                </span>
              </span>
            </button>

            <Popover>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  data-testid="formula-toggle-potential_calibration"
                  aria-label="Условия калибровки потенциала и дисклеймер C&B"
                  onClick={(e) => e.stopPropagation()}
                  className="-mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-md text-[#6B7280] transition-colors hover:bg-[#F3F4F6] hover:text-[#111827]"
                >
                  <Info className="size-3.5" />
                </button>
              </PopoverTrigger>
              <PopoverContent
                align="end"
                data-testid="formula-body-potential_calibration"
                onClick={(e) => e.stopPropagation()}
                className="w-84 text-xs leading-relaxed"
              >
                <div className="font-semibold text-[#111827]">
                  Калибровка потенциала (C&B контур)
                </div>
                <p className="mt-1 text-[#4B5563]">
                  Подсвечивает аналитиков, готовых к обсуждению роста грейда на
                  комиссии; само повышение зависит от бизнес-результатов и
                  бюджета.
                </p>
                <div className="mt-1.5 rounded bg-[#F4F4F5] px-2 py-1 font-mono text-[11px] text-[#374151]">
                  Ядро 10/10 + ≥5/10 (Middle на Senior) или ≥3/5 (Senior на Lead) + TTL ок
                </div>
                <p
                  data-testid="potential-cb-footnote"
                  className="mt-2 border-l-2 border-[#D1D5DB] pl-2 text-[#4B5563]"
                >
                  Только повод для калибровочной комиссии; не дает автоматического
                  повышения без бизнес-результата и бюджета ФОТ.
                </p>
                {evaluation.activeCount > 0 && (
                  <div className="mt-2 space-y-1 text-[#4B5563]">
                    <div>
                      Допущено ({potentialItems.length}):{" "}
                      {potentialItems.length > 0
                        ? potentialItems
                            .map(
                              (i) =>
                                `${i.employeeName} (с ${i.currentGrade} на ${i.nextGrade}: Ядро ${i.coreClosedCount}/10, превышений ${i.exceededCoreCompetencyIds.length})`
                            )
                            .join("; ")
                        : "0"}
                    </div>
                    {blockedStaleItems.length > 0 && (
                      <div className="font-medium text-[#B45309]">
                        Заблокировано по TTL:{" "}
                        {blockedStaleItems
                          .map((i) => `${i.employeeName} (на ${i.nextGrade})`)
                          .join(", ")}
                      </div>
                    )}
                  </div>
                )}
              </PopoverContent>
            </Popover>
          </div>

          <div className="flex flex-col gap-0.5">
            <p className="line-clamp-1 text-[13px] leading-snug text-[#374151]">
              {potentialItems.length > 0
                ? potentialItems
                    .map(
                      (i) =>
                        `${i.employeeName} (на ${i.nextGrade})`
                    )
                    .join(" · ")
                : evaluation.activeCount === 0
                  ? "Нет активных сотрудников"
                  : "Кандидатов с актуальным TTL нет"}
            </p>
            <p className="text-xs text-[#4B5563]">
              Не дает автопромоушена без ФОТ
              {blockedStaleItems.length > 0
                ? ` · блок TTL: ${blockedStaleItems.map((i) => i.employeeName).join(", ")}`
                : ""}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
