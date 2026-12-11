import { useRef, useState, type KeyboardEvent } from "react";
import { AlertCircle, Clock, HelpCircle, ShieldAlert } from "lucide-react";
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
import type { Category, CompetencyId, Employee } from "@/domain/schema";

interface HeatmapMatrixProps {
  view: RbacView;
  categories: readonly Category[];
  asOfDate: string;
  changedCompetencyIds: readonly CompetencyId[];
  onSelectEmployee: (employeeId: string) => void;
  onSelectCompetency: (competencyId: CompetencyId) => void;
  onToggleExcludeEmployee: (employeeId: string) => void;
  onResetFilters: () => void;
}

const EXCLUDED_CELL_STYLE =
  "bg-[#ECECE9] text-[#6B7280] border border-dashed border-[#D1D5DB]";
const EXCLUDED_GAP_STYLE =
  "border border-[#D1D5DB] bg-[#E5E5E1] text-[#6B7280]";

export function HeatmapMatrix({
  view,
  categories,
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
        className="flex flex-col items-center justify-center gap-3 border-t border-[#EAEAEA] bg-white p-10 text-center"
      >
        <p className="text-sm font-medium text-[#111827]">
          По выбранным фильтрам нет строк или компетенций для отображения.
        </p>
        <button
          type="button"
          onClick={onResetFilters}
          className="rounded-md border border-[#E5E7EB] bg-[#FAFAFA] px-3 py-1.5 text-xs font-medium text-[#111827] transition-colors hover:bg-[#F4F4F5]"
        >
          Сбросить фильтры
        </button>
      </section>
    );
  }

  return (
    <section
      aria-label="Heatmap-матрица компетенций"
      className="flex flex-col"
    >
      <div
        data-testid="heatmap-scroll-container"
        className="relative max-h-[72vh] w-full overflow-auto border-y border-[#EAEAEA] bg-white"
      >
        <table
          data-testid="heatmap-table"
          className="w-full border-separate border-spacing-0 text-left text-xs"
        >
          <thead className="sticky top-0 z-20 bg-white">
            {/* Row 1: 3 clean category group headers */}
            <tr>
              <th
                scope="col"
                className="sticky left-0 z-30 w-[192px] min-w-[192px] max-w-[192px] border-b border-r border-[#EAEAEA] bg-[#FAFAFA] px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#4B5563]"
              >
                Аналитик и роль
              </th>
              {categoryGroups.map((group) => (
                <th
                  key={group.category.id}
                  scope="colgroup"
                  colSpan={group.competencies.length}
                  className="border-b border-r border-[#EAEAEA] bg-[#FAFAFA] px-2 py-1.5 text-center text-[11px] font-semibold uppercase tracking-wider text-[#374151] last:border-r-0"
                >
                  {group.category.name}
                </th>
              ))}
            </tr>

            {/* Row 2: minimal column headers without 24 pill clutter */}
            <tr>
              <th
                scope="col"
                className="sticky left-0 z-30 w-[192px] min-w-[192px] max-w-[192px] border-b border-r border-[#EAEAEA] bg-white px-2.5 py-2 align-bottom text-xs font-medium text-[#4B5563]"
              >
                {view.roleMode === "employee" ? (
                  "Мой профиль"
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <span>Команда ({visibleEmployees.length})</span>
                    {view.canToggleExclude && (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <button
                            type="button"
                            aria-label="Как работает What-If моделирование"
                            className="inline-flex cursor-pointer items-center gap-0.5 rounded px-0.5 text-[11px] font-medium text-[#4B5563] hover:text-[#111827] focus-visible:ring-2 focus-visible:ring-[#1E3A5F]/30 focus-visible:outline-none"
                          >
                            What-If
                            <HelpCircle className="size-3 text-[#6B7280]" aria-hidden="true" />
                          </button>
                        </TooltipTrigger>
                        <TooltipContent>
                          Стресс-тест: выключите сотрудника тумблером, чтобы увидеть, какие навыки останутся без подстраховки при отпуске или уходе.
                        </TooltipContent>
                      </Tooltip>
                    )}
                  </div>
                )}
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
                      "h-1 w-[88px] min-w-[84px] scroll-ml-[192px] border-b border-r border-[#EAEAEA] bg-white px-1 py-1.5 align-top transition-colors duration-150 last:border-r-0",
                      isChangedCol &&
                        "what-if-changed-col shadow-[inset_0_2px_0_0_#D97706]",
                      isHoveredCol && "bg-[#F9FAFB]"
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
                      title={`${comp.name} - открыть шкалу BARS 0-4`}
                      className="flex h-full min-h-[68px] w-full flex-col justify-between gap-1.5 rounded px-1 py-0.5 text-left transition-colors hover:bg-[#F9FAFB] focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
                    >
                      <div className="flex flex-col gap-0.5">
                        {isChangedCol && (
                          <span className="text-[10px] leading-none font-semibold tracking-wide text-[#B45309]">
                            What-If
                          </span>
                        )}
                        <span className="text-[11.5px] leading-tight font-medium text-[#111827]">
                          {comp.shortName}
                        </span>
                      </div>

                      <div
                        data-testid={`competency-badges-${comp.id}`}
                        className="flex flex-nowrap items-center gap-1 whitespace-nowrap text-[10.5px] leading-none tabular-nums"
                      >
                        <span
                          className={cn(
                            "font-medium",
                            comp.criticality === "core"
                              ? "text-[#4B5563]"
                              : "text-[#255384]"
                          )}
                        >
                          {comp.criticality === "core" ? "Ядро" : "Спец."}
                        </span>

                        {view.roleMode === "manager" && (
                          <>
                            <span className="text-[#D1D5DB]">·</span>
                            {busFactorRisk ? (
                              <span className="inline-flex items-center gap-0.5 rounded bg-[#FEE2E2] px-1 py-0.5 text-[10.5px] leading-none font-semibold text-[#991B1B]">
                                <ShieldAlert className="size-2.5" />
                                BF: {carriersCount}
                              </span>
                            ) : (
                              <span className="font-medium text-[#4B5563]">
                                BF: {carriersCount}
                              </span>
                            )}
                          </>
                        )}

                        {hasStaleCarriers && (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span
                                className="inline-flex items-center text-[#B45309]"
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
              const isDimmedByCrosshair =
                hoveredCoord !== null &&
                hoveredCoord.rowIndex >= 0 &&
                !isHoveredRow;

              return (
                <tr
                  key={emp.id}
                  data-testid={`matrix-row-${emp.id}`}
                  data-excluded={isExcluded ? "true" : "false"}
                  className={cn(
                    "transition-opacity duration-150",
                    isExcluded && "bg-[#F4F4F2]",
                    !isExcluded && isHoveredRow && "bg-[#F9FAFB]",
                    !isExcluded && isDimmedByCrosshair && "opacity-75"
                  )}
                >
                  {/* Sticky employee column */}
                  <td
                    className={cn(
                      "sticky left-0 z-10 w-[192px] min-w-[192px] max-w-[192px] border-b border-r border-[#EAEAEA] px-2.5 py-1.5 align-middle transition-colors duration-150",
                      isExcluded ? "bg-[#F4F4F2]" : "bg-white",
                      !isExcluded && isHoveredRow && "bg-[#F9FAFB]"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        data-testid={`employee-name-btn-${emp.id}`}
                        onClick={() => onSelectEmployee(emp.id)}
                        className="group/name flex min-w-0 flex-1 flex-col items-start gap-0.5 text-left focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                      >
                        <span
                          className={cn(
                            "w-full truncate text-[12.5px] font-medium group-hover/name:underline",
                            isExcluded ? "text-[#4B5563]" : "text-[#111827]"
                          )}
                        >
                          {emp.name}
                        </span>
                        <span className="flex flex-wrap items-center gap-x-1 gap-y-0.5 text-[11px] leading-tight text-[#4B5563] tabular-nums">
                          <span>{emp.grade}</span>
                          <span>·</span>
                          <span>{emp.tenureYears} г.</span>
                          {isAiStale && !isExcluded && (
                            <span className="rounded bg-[#FEF3C7] px-1 py-0.5 text-[9.5px] leading-none font-medium text-[#92400E]">
                              AI &gt;180д
                            </span>
                          )}
                          {isStandardStale && !isExcluded && (
                            <span className="rounded bg-[#FEE2E2] px-1 py-0.5 text-[9.5px] leading-none font-medium text-[#991B1B]">
                              Баз. &gt;365д
                            </span>
                          )}
                          {isExcluded && (
                            <span className="rounded bg-[#E5E7EB] px-1 py-0.5 text-[9.5px] leading-none font-medium text-[#4B5563]">
                              Вне расчета
                            </span>
                          )}
                        </span>
                      </button>

                      {view.canToggleExclude && (
                        <div className="flex shrink-0 items-center pl-1">
                          <Switch
                            id={`exclude-switch-${emp.id}`}
                            size="sm"
                            data-testid={`exclude-switch-${emp.id}`}
                            checked={isExcluded}
                            onCheckedChange={() =>
                              onToggleExcludeEmployee(emp.id)
                            }
                            aria-label={`Исключить ${emp.name} из расчета`}
                            title={`Исключить ${emp.name} из расчета (What-If)`}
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
                    const isHoveredCol = hoveredCoord?.colIndex === colIndex;
                    const isCrosshair = isHoveredRow || isHoveredCol;
                    const isChangedCol = changedCompSet.has(comp.id);

                    return (
                      <td
                        key={comp.id}
                        className={cn(
                          "w-[88px] min-w-[84px] scroll-ml-[192px] border-b border-r border-[#EAEAEA] px-1 py-1.5 text-center align-middle transition-colors duration-150 last:border-r-0",
                          isChangedCol && "what-if-changed-col",
                          !isExcluded && isCrosshair && "bg-[#F9FAFB]"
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
                            "relative flex h-8 w-full items-center justify-center gap-1 rounded-md px-1.5 text-sm font-semibold tabular-nums transition-all duration-150 hover:brightness-[0.97] active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-[#2563EB]",
                            isExcluded
                              ? EXCLUDED_CELL_STYLE
                              : LEVEL_BADGE_STYLES[score],
                            !isExcluded &&
                              isCoreCriticalGap &&
                              "ring-1.5 ring-[#DC2626] ring-offset-1 ring-offset-white"
                          )}
                        >
                          <span>{score}</span>

                          {isExcluded ? (
                            gap >= 1 ? (
                              <span
                                className={cn(
                                  "inline-flex items-center rounded px-1 py-0.5 text-[10px] leading-none font-semibold",
                                  EXCLUDED_GAP_STYLE
                                )}
                              >
                                -{gap}
                              </span>
                            ) : null
                          ) : isCoreCriticalGap ? (
                            <span className="inline-flex items-center rounded bg-[#FEE2E2] px-1 py-0.5 text-[10px] leading-none font-bold text-[#991B1B]">
                              -{gap}
                            </span>
                          ) : gap >= 1 ? (
                            <span className="inline-flex items-center rounded bg-[#FEF3C7] px-1 py-0.5 text-[10px] leading-none font-semibold text-[#92400E]">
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
                className="bg-[#FAFAFA]"
              >
                <td className="sticky left-0 z-10 w-[186px] min-w-[186px] max-w-[186px] border-b border-r border-[#EAEAEA] bg-[#FAFAFA] px-2.5 py-2 align-middle">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[11px] leading-tight font-semibold text-[#111827]">
                      Команда (обезличенно)
                    </span>
                    <span className="text-[10px] leading-tight text-[#6B7280]">
                      Фокусы обучения без раскрытия чужих оценок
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
                      className="w-[96px] min-w-[94px] scroll-ml-[186px] border-b border-r border-[#EAEAEA] px-1.5 py-2 text-center align-middle last:border-r-0"
                    >
                      <div className="flex flex-col items-center gap-1">
                        {isTeamFocus ? (
                          <span className="inline-flex items-center gap-0.5 rounded bg-[#FEF3C7] px-1.5 py-0.5 text-[10px] font-medium text-[#92400E]">
                            <AlertCircle className="size-2.5" />
                            Фокус
                          </span>
                        ) : (
                          <span className="text-xs font-normal text-[#4B5563]">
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
