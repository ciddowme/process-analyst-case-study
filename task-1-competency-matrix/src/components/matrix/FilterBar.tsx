import { AlertTriangle, FileText, Filter, HelpCircle, Search, ShieldAlert } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import type {
  Category,
  CategoryId,
  Competency,
  CompetencyId,
  Criticality,
  GapFilter,
  Grade,
  MatrixFilterState,
  Score,
} from "@/domain/schema";

interface FilterBarProps {
  filterState: MatrixFilterState;
  categories: readonly Category[];
  competencies: readonly Competency[];
  shownEmployeesCount: number;
  totalEmployeesCount: number;
  shownCompetenciesCount: number;
  totalCompetenciesCount: number;
  onChange: (patch: Partial<MatrixFilterState>) => void;
  onShowBusFactorRisks: () => void;
  onRunStressTest: () => void;
  onToggleEmployeeGaps: () => void;
  onOpenMyCard: () => void;
}

const LEGEND_ITEMS: Array<{ score: Score; label: string }> = [
  { score: 0, label: "0 Нет опыта" },
  { score: 1, label: "1 Базовый" },
  { score: 2, label: "2 Практик" },
  { score: 3, label: "3 Продвинутый" },
  { score: 4, label: "4 Эксперт" },
];

export function FilterBar({
  filterState,
  categories,
  competencies,
  shownEmployeesCount,
  totalEmployeesCount,
  shownCompetenciesCount,
  totalCompetenciesCount,
  onChange,
  onShowBusFactorRisks,
  onRunStressTest,
  onToggleEmployeeGaps,
  onOpenMyCard,
}: FilterBarProps) {
  const isManager = filterState.roleMode === "manager";
  const competenciesForSelect = competencies.filter((c) => {
    if (filterState.categoryId !== "all" && c.categoryId !== filterState.categoryId) {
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

  const isBusFactorPreset =
    isManager &&
    filterState.activeTrigger === "bus_factor" &&
    filterState.excludedEmployeeIds.length === 0;
  const isStressTestPreset =
    isManager &&
    filterState.excludedEmployeeIds.length === 1 &&
    filterState.excludedEmployeeIds[0] === "e01";
  const isEmployeeGapsActive = !isManager && filterState.gapFilter === "with_gap";

  return (
    <section
      aria-label="Фильтры и панель инструментов матрицы"
      className="flex flex-wrap items-center justify-between gap-1.5 py-1.5"
    >
      {/* Left: flat Linear-style compact filter controls */}
      <div className="flex flex-wrap items-center gap-1">
        {isManager && (
          <div className="relative w-full shrink-0 sm:w-[202px]">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-[#6B7280]" />
            <Input
              type="search"
              value={filterState.search}
              onChange={(e) => onChange({ search: e.target.value })}
              placeholder="Поиск по ФИО, роли"
              aria-label="Поиск по сотруднику"
              data-testid="filter-search"
              className="h-7 border-[#E5E7EB] bg-[#FAFAFA] pr-2 pl-8 text-xs text-[#111827] transition-colors placeholder:text-[#9CA3AF] focus-visible:bg-white"
            />
          </div>
        )}

        {isManager && (
          <Select
            value={filterState.grade}
            onValueChange={(value) => onChange({ grade: value as "all" | Grade })}
          >
            <SelectTrigger
              size="sm"
              aria-label="Фильтр по грейду"
              data-testid="filter-grade"
              className="h-7 w-auto border-[#E5E7EB] bg-[#FAFAFA] px-1.5 text-xs text-[#111827] hover:bg-[#F4F4F5]"
            >
              <SelectValue placeholder="Грейд" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectLabel>Грейд</SelectLabel>
                <SelectItem value="all">Все грейды</SelectItem>
                <SelectItem value="Middle">Middle</SelectItem>
                <SelectItem value="Senior">Senior</SelectItem>
                <SelectItem value="Lead">Lead</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        )}

        <Select
          value={filterState.categoryId}
          onValueChange={(value) => {
            const nextCat = value as "all" | CategoryId;
            const keepCompetency =
              nextCat === "all" ||
              filterState.competencyId === "all" ||
              competencies.some(
                (c) => c.id === filterState.competencyId && c.categoryId === nextCat
              );
            onChange({
              categoryId: nextCat,
              competencyId: keepCompetency ? filterState.competencyId : "all",
            });
          }}
        >
          <SelectTrigger
            size="sm"
            aria-label="Фильтр по категории"
            data-testid="filter-category"
            className="h-7 w-auto border-[#E5E7EB] bg-[#FAFAFA] px-1.5 text-xs text-[#111827] hover:bg-[#F4F4F5]"
          >
            <SelectValue placeholder="Категория" />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectLabel>Категория</SelectLabel>
              <SelectItem value="all">Все категории</SelectItem>
              {categories.map((cat) => (
                <SelectItem key={cat.id} value={cat.id}>
                  {cat.name}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>

        {isManager && (
          <>
            <Select
              value={filterState.competencyId}
              onValueChange={(value) =>
                onChange({ competencyId: value as "all" | CompetencyId })
              }
            >
              <SelectTrigger
                size="sm"
                aria-label="Фильтр по компетенции"
                data-testid="filter-competency"
                className="h-7 w-auto max-w-[144px] border-[#E5E7EB] bg-[#FAFAFA] px-1.5 text-xs text-[#111827] hover:bg-[#F4F4F5]"
              >
                <SelectValue placeholder="Компетенция" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectLabel>Компетенция</SelectLabel>
                  <SelectItem value="all">Все компетенции</SelectItem>
                  {competenciesForSelect.map((comp) => (
                    <SelectItem key={comp.id} value={comp.id}>
                      {comp.name}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>

            <Select
              value={filterState.criticality}
              onValueChange={(value) => {
                const nextCrit = value as "all" | Criticality;
                const keepCompetency =
                  nextCrit === "all" ||
                  filterState.competencyId === "all" ||
                  competencies.some(
                    (c) =>
                      c.id === filterState.competencyId &&
                      c.criticality === nextCrit
                  );
                onChange({
                  criticality: nextCrit,
                  competencyId: keepCompetency ? filterState.competencyId : "all",
                });
              }}
            >
              <SelectTrigger
                size="sm"
                aria-label="Фильтр по критичности"
                data-testid="filter-criticality"
                className="h-7 w-auto border-[#E5E7EB] bg-[#FAFAFA] px-1.5 text-xs text-[#111827] hover:bg-[#F4F4F5]"
              >
                <SelectValue placeholder="Критичность" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectLabel>Критичность</SelectLabel>
                  <SelectItem value="all">Любая критичность</SelectItem>
                  <SelectItem value="core">Ядро (10)</SelectItem>
                  <SelectItem value="specialization">Специализация (2)</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </>
        )}

        <Select
          value={filterState.gapFilter}
          onValueChange={(value) =>
            onChange({ gapFilter: value as GapFilter })
          }
        >
          <SelectTrigger
            size="sm"
            aria-label="Фильтр по разрыву"
            data-testid="filter-gap"
            className="h-7 w-auto border-[#E5E7EB] bg-[#FAFAFA] px-1.5 text-xs text-[#111827] hover:bg-[#F4F4F5]"
          >
            <SelectValue placeholder="Разрыв" />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectLabel>Разрыв к цели</SelectLabel>
              <SelectItem value="all">Все оценки</SelectItem>
              <SelectItem value="with_gap">Есть разрыв (&gt;= 1)</SelectItem>
              <SelectItem value="critical_gap">
                Критический Gap &gt;= 2 по Ядру
              </SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>

      {/* Right: quiet scenario shortcuts + live counter + progressive disclosure BARS legend */}
      <div className="flex flex-wrap items-center gap-1">
        {isManager ? (
          <>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  data-testid="preset-bus-factor"
                  onClick={onShowBusFactorRisks}
                  className={cn(
                    "inline-flex h-7 items-center gap-1 rounded-md border px-1.5 text-xs font-medium transition-colors duration-150 active:scale-[0.98]",
                    isBusFactorPreset
                      ? "border-[#18181B] bg-gradient-to-b from-[#27272A] to-[#18181B] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
                      : "border-[#E5E7EB] bg-white text-[#4B5563] hover:bg-[#F4F4F5] hover:text-[#111827]"
                  )}
                >
                  <ShieldAlert className="size-3" />
                  <span>Риски BF</span>
                  <HelpCircle
                    className={cn(
                      "size-3",
                      isBusFactorPreset ? "text-white/80" : "text-[#6B7280]"
                    )}
                    aria-hidden="true"
                  />
                </button>
              </TooltipTrigger>
              <TooltipContent>
                Показывает навыки, где остался 0 или 1 специалист с уровнем 3 или 4 (зависимость от одного человека).
              </TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  data-testid="preset-stress-test"
                  onClick={onRunStressTest}
                  className={cn(
                    "inline-flex h-7 items-center gap-1 rounded-md border px-1.5 text-xs font-medium transition-colors duration-150 active:scale-[0.98]",
                    isStressTestPreset
                      ? "border-[#B45309] bg-[#FEF3C7] text-[#78350F]"
                      : "border-[#E5E7EB] bg-white text-[#4B5563] hover:bg-[#F4F4F5] hover:text-[#111827]"
                  )}
                >
                  <AlertTriangle className="size-3" />
                  <span>Уход Lead</span>
                  <HelpCircle
                    className={cn(
                      "size-3",
                      isStressTestPreset ? "text-[#78350F]" : "text-[#6B7280]"
                    )}
                    aria-hidden="true"
                  />
                </button>
              </TooltipTrigger>
              <TooltipContent>
                Стресс-тест: временно исключает Lead из расчета, чтобы увидеть, какие компетенции останутся без подстраховки.
              </TooltipContent>
            </Tooltip>

            <span
              data-testid="matrix-shown-counter"
              className="px-1 text-xs text-[#4B5563] tabular-nums"
              title="Верхние триггеры считаются по всему активному составу"
            >
              {shownEmployeesCount} из {totalEmployeesCount} · {shownCompetenciesCount} из{" "}
              {totalCompetenciesCount}
            </span>
          </>
        ) : (
          <>
            <button
              type="button"
              data-testid="preset-my-gaps"
              onClick={onToggleEmployeeGaps}
              className={cn(
                "inline-flex h-7 items-center gap-1 rounded-md border px-2 text-xs font-medium transition-colors duration-150 active:scale-[0.98]",
                isEmployeeGapsActive
                  ? "border-[#111827] bg-[#111827] text-white"
                  : "border-[#E5E7EB] bg-white text-[#4B5563] hover:bg-[#F4F4F5] hover:text-[#111827]"
              )}
            >
              <Filter className="size-3" />
              {isEmployeeGapsActive ? "Все навыки" : "Мои разрывы"}
            </button>

            <button
              type="button"
              data-testid="preset-my-card"
              onClick={onOpenMyCard}
              className="inline-flex h-7 items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2 text-xs font-medium text-[#4B5563] transition-colors duration-150 hover:bg-[#F4F4F5] hover:text-[#111827] active:scale-[0.98]"
            >
              <FileText className="size-3" />
              Моя карточка 1-on-1
            </button>
          </>
        )}

        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              data-testid="bars-legend-trigger"
              className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium text-[#4B5563] transition-colors hover:bg-[#F4F4F5] hover:text-[#111827]"
            >
              <HelpCircle className="size-3.5" />
              Шкала 0-4
            </button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-[360px] text-xs">
            <div className="font-semibold text-[#111827]">
              Поведенческая шкала BARS (0-4)
            </div>
            <div className="mt-2.5 flex flex-col gap-1.5">
              {LEGEND_ITEMS.map((item) => (
                <div key={item.score} className="flex items-center gap-2">
                  <span
                    className={cn(
                      "inline-flex size-5 shrink-0 items-center justify-center rounded text-[11px] font-semibold tabular-nums",
                      LEVEL_BADGE_STYLES[item.score]
                    )}
                  >
                    {item.score}
                  </span>
                  <span className="text-[#374151]">{item.label.slice(2)}</span>
                </div>
              ))}
            </div>

            <div className="mt-3 border-t border-[#EAEAEA] pt-2.5 text-[11px] leading-relaxed text-[#4B5563]">
              <div>
                <strong className="text-[#111827]">Софт-компетенции 1-4:</strong>{" "}
                масштаб влияния от личной задачи через команду и рабочие группы к
                уровню компании.
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <span className="inline-flex items-center gap-1">
                  <span
                    className={cn(
                      "inline-flex items-center rounded px-1 text-[10px] font-semibold",
                      GAP_MINOR_PILL_STYLE
                    )}
                  >
                    -1
                  </span>
                  <span>разрыв 1 ступень</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <span
                    className={cn(
                      "inline-flex items-center rounded px-1 text-[10px] font-bold",
                      GAP_CRITICAL_PILL_STYLE
                    )}
                  >
                    -2
                  </span>
                  <span>критический разрыв Ядра (≥ 2)</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="inline-flex items-center rounded border border-[#E4E4E7] bg-[#F4F4F5] px-1 text-[10px] font-semibold text-[#18181B]">
                    +1
                  </span>
                  <span>выше цели грейда</span>
                </span>
              </div>
              <div className="mt-2.5 flex flex-col gap-1 border-t border-[#F3F4F6] pt-2 text-[11px] text-[#4B5563]">
                <div>
                  <strong className="text-[#111827]">BF: 1:</strong> риск незаменимости: уровень 3+ по компетенции есть только у 1 человека.
                </div>
                <div>
                  <strong className="text-[#111827]">AI &gt;180д / Баз. &gt;365д:</strong> пора обновить оценку AI-инструментов или годовую калибровку.
                </div>
              </div>
              <div className="mt-2 text-[#6B7280]">
                Верхние триггеры всегда считаются по всему активному составу команды.
              </div>
            </div>
          </PopoverContent>
        </Popover>
      </div>
    </section>
  );
}
