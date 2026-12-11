import { useRef, useState, type KeyboardEvent } from "react";
import { AlertCircle, Clock, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { LEVEL_BADGE_STYLES } from "./scoreStyles";
import {
  calculateGap,
  getTargetLevel,
  isCalibrationStale,
  type RbacView,
} from "@/domain/analytics";
import type {
  Category,
  CompetencyId,
  Employee,
  Score,
} from "@/domain/schema";

interface HeatmapMatrixProps {
  view: RbacView;
  categories: readonly Category[];
  totalEmployeesCount: number;
  totalCompetenciesCount: number;
  asOfDate: string;
  changedCompetencyIds: readonly CompetencyId[];
  onSelectEmployee: (employeeId: string) => void;
  onSelectCompetency: (competencyId: CompetencyId) => void;
  onToggleExcludeEmployee: (employeeId: string) => void;
  onResetFilters: () => void;
}

const EXCLUDED_CELL_STYLE =
  "bg-[#ECECE9] text-[#52524E] border border-dashed border-[#C7C7C2]";
const EXCLUDED_GAP_STYLE =
  "border border-[#C7C7C2] bg-[#E5E5E1] text-[#52524E]";

const LEGEND_ITEMS: Array<{ score: Score; label: string }> = [
  { score: 0, label: "0 Нет опыта" },
  { score: 1, label: "1 Базовый" },
  { score: 2, label: "2 Практик" },
  { score: 3, label: "3 Продвинутый" },
  { score: 4, label: "4 Эксперт" },
];

export function HeatmapMatrix({
  view,
  categories,
  totalEmployeesCount,
  totalCompetenciesCount,
  asOfDate,
  changedCompetencyIds,
  onSelectEmployee,
  onSelectCompetency,
  onToggleExcludeEmployee,
  onResetFilters,
}: HeatmapMatrixProps) {
  const [hoveredCoord, setHoveredCoord] = useState<{
    rowIndex: number;
    colIndex: number;
  } | null>(null);
  const cellRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const visibleCompetencies = view.visibleCompetencies;
  const visibleEmployees = view.visibleEmployees;
  const excludedSet = new Set(view.effectiveExcludedIds);
  const changedCompSet = new Set(changedCompetencyIds);

  // Group visible competencies by category preserving canonical order
  const categoryGroups = categories
    .map((cat) => ({
      category: cat,
      competencies: visibleCompetencies.filter((c) => c.categoryId === cat.id),
    }))
    .filter((group) => group.competencies.length > 0);

  const orderedCompetencies = categoryGroups.flatMap((g) => g.competencies);

  const handleCellKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    rowIndex: number,
    colIndex: number,
    employeeId: string
  ) => {
    const maxRow = visibleEmployees.length - 1;
    const maxCol = orderedCompetencies.length - 1;

    let nextRow = rowIndex;
    let nextCol = colIndex;

    if (event.key === "ArrowRight") {
      nextCol = Math.min(maxCol, colIndex + 1);
    } else if (event.key === "ArrowLeft") {
      nextCol = Math.max(0, colIndex - 1);
    } else if (event.key === "ArrowDown") {
      nextRow = Math.min(maxRow, rowIndex + 1);
    } else if (event.key === "ArrowUp") {
      nextRow = Math.max(0, rowIndex - 1);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onSelectEmployee(employeeId);
      return;
    } else if (event.key === "Escape") {
      setHoveredCoord(null);
      event.currentTarget.blur();
      return;
    } else {
      return;
    }

    event.preventDefault();
    setHoveredCoord({ rowIndex: nextRow, colIndex: nextCol });
    const targetBtn = cellRefs.current[`${nextRow}:${nextCol}`];
    targetBtn?.focus();
  };

  if (orderedCompetencies.length === 0 || visibleEmployees.length === 0) {
    return (
      <section
        aria-label="Матрица компетенций"
        className="flex flex-col items-center justify-center gap-3 rounded-lg border border-[#E5E5E3] bg-white p-8 text-center"
      >
        <p className="text-sm font-medium text-[#1D1D1B]">
          По выбранным фильтрам нет строк или компетенций для отображения.
        </p>
        <button
          type="button"
          onClick={onResetFilters}
          className="rounded-md border border-[#E5E5E3] bg-[#F7F7F6] px-3 py-1.5 text-xs font-medium text-[#1D1D1B] hover:bg-[#E5E5E3]"
        >
          Сбросить фильтры
        </button>
      </section>
    );
  }

  return (
    <section
      aria-label="Heatmap-матрица компетенций"
      className="flex flex-col gap-2"
    >
      {/* Compact legend and visible slice counter above the matrix */}
      <div className="flex flex-col gap-1 rounded-lg border border-[#E5E5E3] bg-[#F7F7F6] px-3 py-1.5 text-xs text-[#4A4A46]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className="font-medium text-[#1D1D1B]">Шкала BARS 0-4:</span>
            {LEGEND_ITEMS.map((item) => (
              <span key={item.score} className="inline-flex items-center gap-1">
                <span
                  className={cn(
                    "inline-flex size-5 items-center justify-center rounded text-[11px] font-semibold",
                    LEVEL_BADGE_STYLES[item.score]
                  )}
                >
                  {item.score}
                </span>
                <span>{item.label.slice(2)}</span>
              </span>
            ))}
            <span className="border-l border-[#C7C7C2] pl-2.5 text-[11px] text-[#4A4A46]">
              Софт 1-4: личная задача -&gt; команда -&gt; рабочие группы -&gt;
              компания
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1">
              <span className="inline-flex items-center rounded border border-[#D97706] bg-[#FEF3C7] px-1 text-[11px] font-semibold text-[#78350F]">
                -1
              </span>
              <span>разрыв 1 ступень</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="inline-flex items-center rounded border border-[#B91C1C] bg-[#FEE2E2] px-1 text-[11px] font-bold text-[#7F1D1D]">
                -2
              </span>
              <span>критический разрыв Ядра (&gt;=2)</span>
            </span>
          </div>
        </div>

        {view.roleMode === "manager" && (
          <div
            data-testid="matrix-shown-counter"
            className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E5E3] pt-1 text-[11px] text-[#3D3D39]"
          >
            <span>
              Показано:{" "}
              <strong className="text-[#1D1D1B]">
                {visibleEmployees.length} из {totalEmployeesCount}
              </strong>{" "}
              аналитиков ·{" "}
              <strong className="text-[#1D1D1B]">
                {orderedCompetencies.length} из {totalCompetenciesCount}
              </strong>{" "}
              компетенций
            </span>
            <span>
              Верхние триггеры считаются по всему активному составу
            </span>
          </div>
        )}
      </div>

      {/* Scrollable matrix container (both vertical sticky header and horizontal sticky column) */}
      <div
        data-testid="heatmap-scroll-container"
        className="relative max-h-[68vh] w-full overflow-auto rounded-lg border border-[#E5E5E3] bg-white"
      >
        <table
          data-testid="heatmap-table"
          className="w-full border-separate border-spacing-0 text-left text-xs"
        >
          <thead className="sticky top-0 z-20 bg-white">
            {/* Row 1: 3 category group headers */}
            <tr>
              <th
                scope="col"
                className="sticky left-0 z-30 w-[186px] min-w-[186px] max-w-[186px] border-b border-r border-[#E5E5E3] bg-[#F7F7F6] px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#4A4A46]"
              >
                Аналитик и роль
              </th>
              {categoryGroups.map((group) => (
                <th
                  key={group.category.id}
                  scope="colgroup"
                  colSpan={group.competencies.length}
                  className="border-b border-r border-[#E5E5E3] bg-[#F7F7F6] px-2 py-1.5 text-center text-[11px] font-semibold uppercase tracking-wide text-[#1D1D1B] last:border-r-0"
                >
                  {group.category.name}
                </th>
              ))}
            </tr>

            {/* Row 2: clickable competency column headers */}
            <tr>
              <th
                scope="col"
                className="sticky left-0 z-30 w-[186px] min-w-[186px] max-w-[186px] border-b border-r border-[#E5E5E3] bg-white px-2 py-1.5 text-[11px] leading-snug font-medium text-[#4A4A46]"
              >
                Клик по ФИО: карточка · По столбцу: шкала BARS
              </th>

              {orderedCompetencies.map((comp, colIndex) => {
                const isHoveredCol = hoveredCoord?.colIndex === colIndex;
                const isChangedCol = changedCompSet.has(comp.id);

                let carriersCount = 0;
                let busFactorRisk = false;
                let hasStaleCarriers = false;

                if (view.roleMode === "manager") {
                  const stat = view.evaluation.competencyStats[comp.id];
                  carriersCount = stat.carriersCount;
                  busFactorRisk =
                    stat.busFactorStatus === "high" ||
                    stat.busFactorStatus === "critical";
                  hasStaleCarriers = stat.staleCarrierEmployeeIds.length > 0;
                }

                return (
                  <th
                    key={comp.id}
                    scope="col"
                    className={cn(
                      "h-1 w-[96px] min-w-[94px] scroll-ml-[186px] border-b border-r border-[#E5E5E3] bg-white px-1 py-1 align-top transition-colors last:border-r-0",
                      isChangedCol && "what-if-changed-col",
                      isHoveredCol && "bg-[#F7F7F6]"
                    )}
                  >
                    <button
                      type="button"
                      data-testid={`competency-header-${comp.id}`}
                      onClick={() => onSelectCompetency(comp.id)}
                      onMouseEnter={() =>
                        setHoveredCoord((prev) =>
                          prev
                            ? { ...prev, colIndex }
                            : { rowIndex: -1, colIndex }
                        )
                      }
                      onMouseLeave={() => setHoveredCoord(null)}
                      title={`${comp.name} (нажмите для открытия шкалы BARS 0-4 и носителей)`}
                      className="flex h-full min-h-[78px] w-full flex-col justify-between gap-1 rounded px-0.5 py-0.5 text-left transition-colors hover:bg-[#F7F7F6] focus-visible:ring-2 focus-visible:ring-[#2C5985]"
                    >
                      <div className="flex flex-col gap-0.5">
                        {isChangedCol && (
                          <span className="inline-flex w-fit items-center rounded border border-[#D97706] bg-[#FEF3C7] px-1 py-0.5 text-[10px] leading-none font-semibold text-[#78350F]">
                            What-If
                          </span>
                        )}
                        <span className="text-[11px] leading-tight font-medium text-[#1D1D1B]">
                          {comp.shortName}
                        </span>
                      </div>

                      <div
                        data-testid={`competency-badges-${comp.id}`}
                        className="flex flex-nowrap items-center gap-0.5 whitespace-nowrap"
                      >
                        <span
                          className={cn(
                            "rounded px-1 py-0.5 text-[10px] leading-none font-medium",
                            comp.criticality === "core"
                              ? "border border-[#D4D4D0] bg-[#F4F4F2] text-[#3D3D39]"
                              : "border border-[#B0CCE9] bg-[#E8EFF7] text-[#132B4A]"
                          )}
                        >
                          {comp.criticality === "core" ? "Ядро" : "Спец."}
                        </span>

                        {view.roleMode === "manager" && (
                          <span
                            className={cn(
                              "inline-flex items-center gap-0.5 rounded px-1 py-0.5 text-[10px] leading-none font-semibold",
                              busFactorRisk
                                ? "border border-[#B91C1C] bg-[#FEE2E2] text-[#7F1D1D]"
                                : "bg-[#F7F7F6] text-[#1D1D1B]"
                            )}
                          >
                            {busFactorRisk && <ShieldAlert className="size-2.5" />}
                            BF: {carriersCount}
                          </span>
                        )}

                        {hasStaleCarriers && (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span
                                className="inline-flex items-center text-[#78350F]"
                                aria-label="У носителей 3+ просрочен TTL"
                              >
                                <Clock className="size-2.5" />
                              </span>
                            </TooltipTrigger>
                            <TooltipContent>
                              У части носителей 3+ просрочен TTL калибровки
                            </TooltipContent>
                          </Tooltip>
                        )}
                      </div>
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody>
            {visibleEmployees.map((emp: Employee, rowIndex: number) => {
              const isExcluded = excludedSet.has(emp.id);
              const isAiStale = isCalibrationStale(
                asOfDate,
                emp.lastCalibrationDate,
                6
              );
              const isStandardStale = isCalibrationStale(
                asOfDate,
                emp.lastCalibrationDate,
                12
              );
              const isHoveredRow = hoveredCoord?.rowIndex === rowIndex;

              return (
                <tr
                  key={emp.id}
                  data-testid={`matrix-row-${emp.id}`}
                  data-excluded={isExcluded ? "true" : "false"}
                  className={cn(
                    "transition-colors",
                    isExcluded && "bg-[#F4F4F2]",
                    !isExcluded && isHoveredRow && "bg-[#F7F7F6]/70"
                  )}
                >
                  {/* Sticky employee column */}
                  <td
                    className={cn(
                      "sticky left-0 z-10 w-[186px] min-w-[186px] max-w-[186px] border-b border-r border-[#E5E5E3] px-2 py-1.5 align-middle",
                      isExcluded ? "bg-[#F4F4F2]" : "bg-white",
                      !isExcluded && isHoveredRow && "bg-[#F7F7F6]"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        data-testid={`employee-name-btn-${emp.id}`}
                        onClick={() => onSelectEmployee(emp.id)}
                        className="flex min-w-0 flex-1 flex-col items-start gap-0.5 text-left hover:underline focus-visible:ring-2 focus-visible:ring-[#2C5985]"
                      >
                        <span
                          className={cn(
                            "w-full truncate text-xs font-semibold",
                            isExcluded ? "text-[#52524E]" : "text-[#1D1D1B]"
                          )}
                        >
                          {emp.name}
                        </span>
                        <span className="flex flex-wrap items-center gap-1 text-[10px] leading-tight text-[#4A4A46]">
                          <span>{emp.grade}</span>
                          <span>·</span>
                          <span>{emp.tenureYears} г.</span>
                          {isAiStale && !isExcluded && (
                            <Badge
                              variant="outline"
                              className="h-3.5 border-[#D97706] bg-[#FEF3C7] px-1 text-[10px] font-medium text-[#78350F]"
                            >
                              AI &gt;180д
                            </Badge>
                          )}
                          {isStandardStale && !isExcluded && (
                            <Badge
                              variant="outline"
                              className="h-3.5 border-[#B91C1C] bg-[#FEE2E2] px-1 text-[10px] font-medium text-[#7F1D1D]"
                            >
                              Баз. &gt;365д
                            </Badge>
                          )}
                          {isExcluded && (
                            <Badge
                              variant="outline"
                              className="h-3.5 border-[#C7C7C2] bg-[#ECECE9] px-1 text-[10px] font-medium text-[#52524E]"
                            >
                              Вне расчета
                            </Badge>
                          )}
                        </span>
                      </button>

                      {view.canToggleExclude && (
                        <div className="flex shrink-0 flex-col items-end gap-0.5 pl-1">
                          <label
                            htmlFor={`exclude-switch-${emp.id}`}
                            className="cursor-pointer text-[9.5px] leading-none font-medium text-[#3D3D39]"
                          >
                            Исключить
                          </label>
                          <Switch
                            id={`exclude-switch-${emp.id}`}
                            size="sm"
                            data-testid={`exclude-switch-${emp.id}`}
                            checked={isExcluded}
                            onCheckedChange={() =>
                              onToggleExcludeEmployee(emp.id)
                            }
                            aria-label={`Исключить ${emp.name} из расчета`}
                          />
                        </div>
                      )}
                    </div>
                  </td>

                  {/* 12 competency cells */}
                  {orderedCompetencies.map((comp, colIndex) => {
                    const score = emp.scores[comp.id];
                    const target = getTargetLevel(comp, emp.grade);
                    const gap = calculateGap(score, target);
                    const isCoreCriticalGap =
                      comp.criticality === "core" && gap >= 2;
                    const isCrosshair =
                      hoveredCoord !== null &&
                      (hoveredCoord.rowIndex === rowIndex ||
                        hoveredCoord.colIndex === colIndex);
                    const isChangedCol = changedCompSet.has(comp.id);

                    return (
                      <td
                        key={comp.id}
                        className={cn(
                          "w-[96px] min-w-[94px] scroll-ml-[186px] border-b border-r border-[#E5E5E3] px-1.5 py-1.5 text-center align-middle transition-colors last:border-r-0",
                          isChangedCol && "what-if-changed-col",
                          !isExcluded && isCrosshair && "bg-[#F7F7F6]"
                        )}
                      >
                        <button
                          ref={(el) => {
                            cellRefs.current[`${rowIndex}:${colIndex}`] = el;
                          }}
                          type="button"
                          data-testid={`cell-${emp.id}-${comp.id}`}
                          onClick={() => onSelectEmployee(emp.id)}
                          onMouseEnter={() =>
                            setHoveredCoord({ rowIndex, colIndex })
                          }
                          onMouseLeave={() => setHoveredCoord(null)}
                          onFocus={() =>
                            setHoveredCoord({ rowIndex, colIndex })
                          }
                          onKeyDown={(e) =>
                            handleCellKeyDown(e, rowIndex, colIndex, emp.id)
                          }
                          aria-label={`${emp.name}, ${comp.name}: уровень ${score}, цель ${target}, разрыв ${gap}${isExcluded ? ", исключен из расчета" : ""}`}
                          className={cn(
                            "relative flex h-9 w-full items-center justify-center gap-1 rounded-md px-1.5 text-sm font-semibold transition-shadow focus-visible:ring-2 focus-visible:ring-[#2C5985]",
                            isExcluded
                              ? EXCLUDED_CELL_STYLE
                              : LEVEL_BADGE_STYLES[score],
                            !isExcluded &&
                              isCoreCriticalGap &&
                              "ring-2 ring-[#B91C1C] ring-offset-1 ring-offset-white"
                          )}
                        >
                          <span>{score}</span>

                          {isExcluded ? (
                            gap >= 1 ? (
                              <span
                                className={cn(
                                  "inline-flex items-center rounded px-1 py-0.5 text-[11px] leading-none font-semibold",
                                  EXCLUDED_GAP_STYLE
                                )}
                              >
                                -{gap}
                              </span>
                            ) : null
                          ) : isCoreCriticalGap ? (
                            <span className="inline-flex items-center rounded border border-[#B91C1C] bg-[#FEE2E2] px-1 py-0.5 text-[11px] leading-none font-bold text-[#7F1D1D]">
                              -{gap}
                            </span>
                          ) : gap >= 1 ? (
                            <span className="inline-flex items-center rounded border border-[#D97706] bg-[#FEF3C7] px-1 py-0.5 text-[11px] leading-none font-semibold text-[#78350F]">
                              -{gap}
                            </span>
                          ) : null}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              );
            })}

            {/* Anonymized team summary row ONLY in employee RBAC mode */}
            {view.roleMode === "employee" && (
              <tr
                data-testid="employee-anonymized-team-row"
                className="bg-[#F7F7F6]"
              >
                <td className="sticky left-0 z-10 w-[186px] min-w-[186px] max-w-[186px] border-b border-r border-[#E5E5E3] bg-[#F7F7F6] px-2 py-2 align-middle">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[11px] leading-tight font-semibold text-[#1D1D1B]">
                      Команда (обезличенно)
                    </span>
                    <span className="text-[10px] leading-tight text-[#4A4A46]">
                      Фокусы обучения без раскрытия чужих оценок и Bus Factor
                    </span>
                  </div>
                </td>

                {orderedCompetencies.map((comp) => {
                  const stat = view.teamSummary.find(
                    (s) => s.competencyId === comp.id
                  );
                  const isTeamFocus = stat?.isTeamFocus ?? false;

                  return (
                    <td
                      key={comp.id}
                      className="w-[96px] min-w-[94px] scroll-ml-[186px] border-b border-r border-[#E5E5E3] px-1.5 py-2 text-center align-middle last:border-r-0"
                    >
                      <div className="flex flex-col items-center gap-1">
                        {isTeamFocus ? (
                          <span className="inline-flex items-center gap-0.5 rounded border border-[#D97706] bg-[#FEF3C7] px-1.5 py-0.5 text-[10px] font-medium text-[#78350F]">
                            <AlertCircle className="size-2.5" />
                            Фокус
                          </span>
                        ) : (
                          <span className="text-[11px] font-medium text-[#4A4A46]">
                            В норме
                          </span>
                        )}
                      </div>
                    </td>
                  );
                })}
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
