import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { AlertCircle, Clock, HelpCircle } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import {
  GAP_CRITICAL_PILL_STYLE,
  GAP_MINOR_PILL_STYLE,
  LEVEL_BADGE_STYLES,
} from "./scoreStyles";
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

const LEVEL_SHORT_NAMES: Record<number, string> = {
  0: "Нет опыта",
  1: "С наставником",
  2: "Самостоятельно",
  3: "Автономный эксперт",
  4: "Лидер практики",
};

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
  const [cellTooltip, setCellTooltip] = useState<{
    rect: DOMRect;
    empName: string;
    compName: string;
    score: number;
    target: number;
    gap: number;
    isCoreCriticalGap: boolean;
    isExcluded: boolean;
  } | null>(null);
  const cellRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    const clearTooltip = () => setCellTooltip(null);
    window.addEventListener("scroll", clearTooltip, true);
    return () => window.removeEventListener("scroll", clearTooltip, true);
  }, []);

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
      setCellTooltip(null);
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
                            className="inline-flex cursor-pointer items-center gap-0.5 rounded px-0.5 text-[11px] font-medium text-[#4B5563] hover:text-[#111827] focus-visible:ring-2 focus-visible:ring-[#18181B]/25 focus-visible:outline-none"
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
                      className="flex h-full min-h-[68px] w-full flex-col justify-between gap-1.5 rounded px-1 py-0.5 text-left transition-colors hover:bg-[#F9FAFB] focus-visible:ring-2 focus-visible:ring-[#27272A]"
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
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span
                              className={cn(
                                "cursor-help font-medium underline decoration-dotted decoration-[#D4D4D8] underline-offset-2",
                                comp.criticality === "core"
                                  ? "text-[#71717A]"
                                  : "text-[#27272A]"
                              )}
                            >
                              {comp.criticality === "core" ? "Ядро" : "Спец."}
                            </span>
                          </TooltipTrigger>
                          <TooltipContent>
                            {comp.criticality === "core"
                              ? "Ядро: обязательная компетенция для каждого аналитика команды. Разрыв >= 2 ступ. считается критическим."
                              : "Специализация: профильный навык для части команды. По ней особенно важно иметь 2+ носителей."}
                          </TooltipContent>
                        </Tooltip>

                        {view.roleMode === "manager" && (
                          <>
                            <span className="text-[#D1D5DB]">·</span>
                            {busFactorRisk ? (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <span
                                    data-testid={`bf-badge-${comp.id}`}
                                    className="inline-flex cursor-help items-center gap-0.5 rounded bg-[#FEE2E2] px-1 py-0.5 text-[10.5px] leading-none font-semibold text-[#991B1B]"
                                  >
                                    <HelpCircle className="size-2.5 shrink-0" />
                                    BF: {carriersCount}
                                  </span>
                                </TooltipTrigger>
                                <TooltipContent>
                                  {carriersCount === 0
                                    ? "Bus Factor = 0: в активном составе не осталось ни одного носителя уровня 3+. Компетенция полностью без подстраховки."
                                    : `Bus Factor (фактор незаменимости) = ${carriersCount}: в команде только ${carriersCount} человек с уровнем 3+. Если уйдет или заболеет, навык некому подстраховать.`}
                                </TooltipContent>
                              </Tooltip>
                            ) : (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <span
                                    data-testid={`bf-badge-${comp.id}`}
                                    className="cursor-help font-medium text-[#4B5563] underline decoration-dotted decoration-[#D4D4D8] underline-offset-2"
                                  >
                                    BF: {carriersCount}
                                  </span>
                                </TooltipTrigger>
                                <TooltipContent>
                                  Bus Factor = {carriersCount}: в команде {carriersCount} чел. с уровнем 3+, риск единой точки отказа подстрахован.
                                </TooltipContent>
                              </Tooltip>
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
                        className="group/name flex min-w-0 flex-1 flex-col items-start gap-0.5 text-left focus-visible:ring-2 focus-visible:ring-[#27272A]"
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
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <span className="inline-flex cursor-help items-center gap-0.5 rounded bg-[#FEF3C7] px-1 py-0.5 text-[9.5px] leading-none font-medium text-[#92400E]">
                                  AI &gt;180д
                                  <HelpCircle className="size-2 shrink-0" />
                                </span>
                              </TooltipTrigger>
                              <TooltipContent>
                                Оценка AI-навыков старше 180 дней: инструменты ИИ быстро меняются, нужна быстрая перекалибровка.
                              </TooltipContent>
                            </Tooltip>
                          )}
                          {isStandardStale && !isExcluded && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <span className="inline-flex cursor-help items-center gap-0.5 rounded bg-[#FEE2E2] px-1 py-0.5 text-[9.5px] leading-none font-medium text-[#991B1B]">
                                  Баз. &gt;365д
                                  <HelpCircle className="size-2 shrink-0" />
                                </span>
                              </TooltipTrigger>
                              <TooltipContent>
                                Ежегодная базовая калибровка просрочена (старше 365 дней): стоит обновить оценку по новым артефактам.
                              </TooltipContent>
                            </Tooltip>
                          )}
                          {isExcluded && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <span className="inline-flex cursor-help items-center gap-0.5 rounded bg-[#E5E7EB] px-1 py-0.5 text-[9.5px] leading-none font-medium text-[#4B5563]">
                                  Вне расчета
                                </span>
                              </TooltipTrigger>
                              <TooltipContent>
                                Сотрудник временно исключен What-If сценарием для проверки устойчивости команды.
                              </TooltipContent>
                            </Tooltip>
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
                          onMouseEnter={(e) => {
                            setHoveredCoord({ rowIndex, colIndex });
                            setCellTooltip({
                              rect: e.currentTarget.getBoundingClientRect(),
                              empName: emp.name,
                              compName: comp.shortName,
                              score,
                              target,
                              gap,
                              isCoreCriticalGap,
                              isExcluded,
                            });
                          }}
                          onMouseLeave={() => {
                            setHoveredCoord(null);
                            setCellTooltip(null);
                          }}
                          onFocus={(e) => {
                            setHoveredCoord({ rowIndex, colIndex });
                            setCellTooltip({
                              rect: e.currentTarget.getBoundingClientRect(),
                              empName: emp.name,
                              compName: comp.shortName,
                              score,
                              target,
                              gap,
                              isCoreCriticalGap,
                              isExcluded,
                            });
                          }}
                          onBlur={() => setCellTooltip(null)}
                          onKeyDown={(e) =>
                            handleCellKeyDown(e, rowIndex, colIndex, emp.id)
                          }
                          aria-label={`${emp.name}, ${comp.name}: уровень ${score}, цель ${target}, разрыв ${gap}${isExcluded ? ", исключен из расчета" : ""}`}
                          className={cn(
                            "relative flex h-8 w-full items-center justify-center gap-1 rounded-md px-1.5 text-sm font-semibold tabular-nums transition-all duration-150 hover:brightness-[0.97] active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-[#27272A]",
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
                            <span
                              className={cn(
                                "inline-flex items-center rounded px-1 py-0.5 text-[10px] leading-none font-bold",
                                GAP_CRITICAL_PILL_STYLE
                              )}
                            >
                              -{gap}
                            </span>
                          ) : gap >= 1 ? (
                            <span
                              className={cn(
                                "inline-flex items-center rounded px-1 py-0.5 text-[10px] leading-none font-semibold",
                                GAP_MINOR_PILL_STYLE
                              )}
                            >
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
      {cellTooltip &&
        createPortal(
          <div
            data-testid="matrix-cell-tooltip"
            role="tooltip"
            style={{
              left: Math.min(
                Math.max(
                  12,
                  cellTooltip.rect.left + cellTooltip.rect.width / 2 - 132
                ),
                window.innerWidth - 276
              ),
              ...(cellTooltip.rect.top > 136
                ? {
                    bottom: window.innerHeight - cellTooltip.rect.top + 8,
                  }
                : {
                    top: cellTooltip.rect.bottom + 8,
                  }),
            }}
            className="pointer-events-none fixed z-50 w-[264px] rounded-lg border border-[#27272A] bg-[#18181B] px-3 py-2 text-[11px] leading-relaxed text-white shadow-lg"
          >
            <div className="font-semibold text-white">
              {cellTooltip.empName} · {cellTooltip.compName}
            </div>
            <div className="mt-0.5 text-[#E4E4E7]">
              Уровень {cellTooltip.score} ({LEVEL_SHORT_NAMES[cellTooltip.score]}) · Цель грейда: {cellTooltip.target}
            </div>
            {cellTooltip.gap >= 1 ? (
              <div
                className={
                  cellTooltip.isCoreCriticalGap
                    ? "mt-0.5 font-medium text-[#FCA5A5]"
                    : "mt-0.5 font-medium text-[#FDE68A]"
                }
              >
                {cellTooltip.isCoreCriticalGap
                  ? `Критический разрыв -${cellTooltip.gap}: Ядро ниже цели на ${cellTooltip.gap} ступ.`
                  : `Разрыв -${cellTooltip.gap}: до цели грейда не хватает ${cellTooltip.gap} ступ.`}
              </div>
            ) : cellTooltip.score > cellTooltip.target ? (
              <div className="mt-0.5 font-medium text-[#A7F3D0]">
                Выше цели грейда (+{cellTooltip.score - cellTooltip.target} ступ.)
              </div>
            ) : (
              <div className="mt-0.5 text-[#A1A1AA]">
                Цель грейда закрыта без разрыва
              </div>
            )}
            {cellTooltip.isExcluded && (
              <div className="mt-0.5 text-[#D4D4D8]">
                Сотрудник исключен What-If сценарием из расчета рисков.
              </div>
            )}
            <div className="mt-1 text-[10px] text-[#A1A1AA]">
              Нажмите на ячейку, чтобы открыть карточку 1-on-1
            </div>
          </div>,
          document.body
        )}
    </section>
  );
}
