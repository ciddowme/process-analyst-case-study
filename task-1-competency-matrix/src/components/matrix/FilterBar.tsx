import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type {
  Category,
  CategoryId,
  Competency,
  CompetencyId,
  Criticality,
  GapFilter,
  Grade,
  MatrixFilterState,
} from "@/domain/schema";

interface FilterBarProps {
  filterState: MatrixFilterState;
  categories: readonly Category[];
  competencies: readonly Competency[];
  onChange: (patch: Partial<MatrixFilterState>) => void;
}

export function FilterBar({
  filterState,
  categories,
  competencies,
  onChange,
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

  return (
    <section
      aria-label="Фильтры матрицы"
      className="flex flex-wrap items-center gap-2 rounded-lg border border-[#E5E5E3] bg-white px-3 py-1.5"
    >
      {isManager && (
        <div className="relative w-full shrink-0 sm:w-[230px]">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-[#52524E]" />
          <Input
            type="search"
            value={filterState.search}
            onChange={(e) => onChange({ search: e.target.value })}
            placeholder="Поиск по ФИО или роли"
            aria-label="Поиск по сотруднику"
            data-testid="filter-search"
            className="h-8 border-[#E5E5E3] bg-white pr-2 pl-8 text-xs text-[#1D1D1B] placeholder:text-[#52524E]"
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
            className="h-8 min-w-[130px] border-[#E5E5E3] bg-white text-xs text-[#1D1D1B]"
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
          className="h-8 min-w-[175px] border-[#E5E5E3] bg-white text-xs text-[#1D1D1B]"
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
          className="h-8 min-w-[200px] max-w-[280px] border-[#E5E5E3] bg-white text-xs text-[#1D1D1B]"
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
                c.id === filterState.competencyId && c.criticality === nextCrit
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
          className="h-8 min-w-[155px] border-[#E5E5E3] bg-white text-xs text-[#1D1D1B]"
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
          className="h-8 min-w-[180px] border-[#E5E5E3] bg-white text-xs text-[#1D1D1B]"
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
    </section>
  );
}
