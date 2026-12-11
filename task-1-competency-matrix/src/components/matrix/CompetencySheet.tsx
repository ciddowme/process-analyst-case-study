import { Clock, FileCheck2, ShieldAlert, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { LEVEL_BADGE_STYLES } from "./scoreStyles";
import { isCalibrationStale, type RbacView } from "@/domain/analytics";
import type { Competency, Grade, MatrixDataset, Score } from "@/domain/schema";

interface CompetencySheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dataset: MatrixDataset;
  view: RbacView;
  competency: Competency | null;
}

const GRADES: readonly Grade[] = ["Middle", "Senior", "Lead"];

export function CompetencySheet({
  open,
  onOpenChange,
  dataset,
  view,
  competency,
}: CompetencySheetProps) {
  if (!competency) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side="right"
          className="w-full sm:w-[500px] sm:max-w-[500px] data-[side=right]:sm:max-w-[500px]"
        >
          <SheetHeader>
            <SheetTitle>Карточка компетенции</SheetTitle>
            <SheetDescription>
              Выберите заголовок столбца в матрице
            </SheetDescription>
          </SheetHeader>
        </SheetContent>
      </Sheet>
    );
  }

  const category = dataset.categories.find(
    (c) => c.id === competency.categoryId
  );

  // Active roster depends on RBAC mode: in employee mode always full team without exclusions
  const excludedSet =
    view.roleMode === "manager"
      ? new Set(view.effectiveExcludedIds)
      : new Set<string>();
  const activeEmployees = dataset.employees.filter(
    (e) => !excludedSet.has(e.id)
  );

  const carriers = activeEmployees
    .filter((e) => e.scores[competency.id] >= 3)
    .sort((a, b) => {
      const diff = b.scores[competency.id] - a.scores[competency.id];
      return diff !== 0 ? diff : a.name.localeCompare(b.name, "ru");
    });

  // Level 2 backup candidates are manager-only to avoid exposing individual peer scores < 3
  const level2Candidates =
    view.roleMode === "manager"
      ? activeEmployees
          .filter((e) => e.scores[competency.id] === 2)
          .sort((a, b) => a.name.localeCompare(b.name, "ru"))
      : [];

  const viewerScore =
    view.roleMode === "employee"
      ? view.viewerEmployee.scores[competency.id]
      : null;

  const hasActiveEmployees = activeEmployees.length > 0;
  const isBusFactorRisk = hasActiveEmployees && carriers.length <= 1;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        data-testid="competency-sheet"
        className="w-full overflow-y-auto bg-white p-0 sm:w-[500px] sm:max-w-[500px] data-[side=right]:sm:max-w-[500px]"
      >
        <SheetHeader className="border-b border-[#E5E5E3] bg-[#F7F7F6] px-5 py-4 pr-12">
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant="outline"
              className="border-[#E5E5E3] bg-white text-xs text-[#4A4A46]"
            >
              {category?.name}
            </Badge>
            <Badge
              className={cn(
                "text-xs",
                competency.criticality === "core"
                  ? "border border-[#E5E5E3] bg-white text-[#1D1D1B] hover:bg-white"
                  : "border border-[#B0CCE9] bg-[#E8EFF7] text-[#132B4A] hover:bg-[#E8EFF7]"
              )}
            >
              {competency.criticality === "core" ? "Ядро" : "Специализация"}
            </Badge>
            <Badge
              variant="outline"
              className="border-[#E5E5E3] bg-white text-xs text-[#4A4A46]"
            >
              TTL: {competency.ttlMonths} мес.
            </Badge>
          </div>

          <SheetTitle className="mt-1 text-lg font-semibold text-[#1D1D1B]">
            {competency.name}
          </SheetTitle>

          <SheetDescription className="text-xs text-[#4A4A46]">
            Целевые уровни: Middle {competency.targets.Middle} · Senior{" "}
            {competency.targets.Senior} · Lead {competency.targets.Lead}
          </SheetDescription>
        </SheetHeader>

        <div className="flex flex-col gap-5 p-5">
          {/* Vacancy traceability and verifiable artifacts */}
          <section className="flex flex-col gap-2.5 rounded-lg border border-[#E5E5E3] bg-white p-3.5 text-xs">
            <div>
              <h3 className="font-semibold text-[#1D1D1B]">
                Трассировка к вакансии
              </h3>
              <p className="mt-1 leading-relaxed text-[#4A4A46]">
                {competency.vacancyTraceability}
              </p>
            </div>

            <div className="border-t border-[#E5E5E3] pt-2.5">
              <h3 className="flex items-center gap-1.5 font-semibold text-[#1D1D1B]">
                <FileCheck2 className="size-3.5 text-[#2C5985]" />
                Проверяемые артефакты для подтверждения уровня 2-4
              </h3>
              <p className="mt-1 leading-relaxed text-[#4A4A46]">
                {competency.verifiableArtifacts}
              </p>
              <div className="mt-2 rounded border border-[#E5E5E3] bg-[#F7F7F6] px-2.5 py-2 text-[11px] leading-relaxed text-[#4A4A46]">
                <span className="font-semibold text-[#1D1D1B]">
                  Граница уровней:
                </span>{" "}
                <strong>2</strong> - типовые задачи своего участка;{" "}
                <strong>3</strong> - автономные сквозные задачи;{" "}
                <strong>4</strong> - стандарты практики и сложные кросс-блоковые
                кейсы. Участие носителей уровня 3 в парном обмене опытом и
                кросс-ревью добровольно.
              </div>
            </div>
          </section>

          {/* Behavioral BARS 0-4 scale for this competency */}
          <section
            aria-label="Поведенческая шкала BARS 0-4"
            className="flex flex-col gap-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#1D1D1B]">
                Поведенческая шкала BARS (0-4)
              </h3>
              <span className="text-[11px] text-[#4A4A46]">
                {category?.barsKind === "soft"
                  ? "Софт-шкала: масштаб влияния (личная задача -> компания)"
                  : "Хард-шкала: уровень 3 = автономное мастерство без менторства"}
              </span>
            </div>

            <div className="flex flex-col gap-1.5">
              {competency.barsIndicators.map((indicatorText, level) => {
                const softScope =
                  category?.barsKind === "soft"
                    ? dataset.barsScales.soft[level]?.impactScope
                    : dataset.barsScales.hard[level]?.label;

                const matchingTargetGrades = GRADES.filter(
                  (grade) => competency.targets[grade] === level
                );
                const isViewerLevel = viewerScore === level;

                return (
                  <div
                    key={level}
                    className={cn(
                      "flex flex-col gap-0.5 rounded-md border p-2.5 text-xs",
                      isViewerLevel
                        ? "border-[#2C5985] bg-[#E8EFF7]/40"
                        : "border-[#E5E5E3] bg-white"
                    )}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        data-testid={`bars-level-badge-${level}`}
                        className={cn(
                          "inline-flex size-5 shrink-0 items-center justify-center rounded text-[11px] font-semibold",
                          LEVEL_BADGE_STYLES[level as Score]
                        )}
                      >
                        {level}
                      </span>
                      {softScope && (
                        <span className="font-semibold text-[#1D1D1B]">
                          {softScope}
                        </span>
                      )}
                      {matchingTargetGrades.length > 0 && (
                        <span className="inline-flex flex-wrap items-center gap-1">
                          {matchingTargetGrades.map((grade) => (
                            <Badge
                              key={grade}
                              variant="outline"
                              className="h-4 border-[#B0CCE9] bg-[#E8EFF7] px-1.5 text-[10px] font-medium text-[#132B4A]"
                            >
                              Цель {grade}
                            </Badge>
                          ))}
                        </span>
                      )}
                      {isViewerLevel && (
                        <Badge className="h-4 bg-[#2C5985] px-1.5 text-[10px] font-semibold text-white hover:bg-[#2C5985]">
                          Ваш уровень
                        </Badge>
                      )}
                    </div>
                    <p className="pl-7 leading-relaxed text-[#4A4A46]">
                      {indicatorText.replace(/^\d+\s*-\s*/, "")}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Active carriers level 3-4 */}
          <section
            aria-label="Носители уровня 3-4"
            className="flex flex-col gap-2"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#1D1D1B]">
                <Users className="size-4 text-[#2C5985]" />
                {view.roleMode === "manager"
                  ? `Носители уровня 3-4 (Bus Factor: ${carriers.length})`
                  : "Коллеги уровня 3-4 для добровольной консультации"}
              </h3>
              {view.roleMode === "manager" &&
                (!hasActiveEmployees ? (
                  <Badge
                    variant="outline"
                    className="border-[#E5E5E3] bg-[#F7F7F6] text-[11px] font-medium text-[#4A4A46]"
                  >
                    Нет активных сотрудников в расчете
                  </Badge>
                ) : (
                  isBusFactorRisk && (
                    <Badge className="border border-[#B91C1C] bg-[#FEE2E2] text-[11px] font-semibold text-[#7F1D1D] hover:bg-[#FEE2E2]">
                      <ShieldAlert className="size-3" />
                      Риск Bus Factor
                    </Badge>
                  )
                ))}
            </div>

            {!hasActiveEmployees ? (
              <p className="rounded-md border border-[#E5E5E3] bg-[#F7F7F6] p-3 text-xs text-[#4A4A46]">
                Нет активных сотрудников в расчете - оценка Bus Factor
                приостановлена.
              </p>
            ) : carriers.length === 0 ? (
              <p
                className={cn(
                  "rounded-md border p-3 text-xs font-medium",
                  view.roleMode === "manager"
                    ? "border-[#B91C1C] bg-[#FEE2E2] text-[#7F1D1D]"
                    : "border-[#E5E5E3] bg-[#F7F7F6] text-[#4A4A46]"
                )}
              >
                {view.roleMode === "manager"
                  ? "В активном составе нет носителей уровня 3+ (критический риск)."
                  : "Нет доступных коллег уровня 3+ в текущем составе."}
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {carriers.map((emp) => {
                  const compTtlStale = isCalibrationStale(
                    dataset.asOfDate,
                    emp.lastCalibrationDate,
                    competency.ttlMonths
                  );
                  return (
                    <div
                      key={emp.id}
                      className="flex items-center gap-1.5 rounded-md border border-[#B0CCE9] bg-[#E8EFF7] px-2.5 py-1.5 text-xs text-[#132B4A]"
                    >
                      <span className="font-semibold">{emp.name}</span>
                      {view.roleMode === "manager" && (
                        <span>· уровень {emp.scores[competency.id]}</span>
                      )}
                      {view.roleMode === "manager" && compTtlStale && (
                        <span
                          className="inline-flex items-center gap-0.5 rounded border border-[#D97706] bg-[#FEF3C7] px-1 py-0.5 text-[11px] font-medium text-[#78350F]"
                          title={`Калибровка по этой компетенции просрочена (TTL ${competency.ttlMonths} мес.)`}
                        >
                          <Clock className="size-2.5" />
                          TTL просрочен
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Manager-only: level 2 backup candidates */}
          {view.roleMode === "manager" ? (
            <section
              aria-label="Ближайшие кандидаты уровня 2 на подстраховку"
              className="flex flex-col gap-2"
            >
              <h3 className="text-sm font-semibold text-[#1D1D1B]">
                Ближайшие кандидаты уровня 2 на подстраховку (
                {level2Candidates.length})
              </h3>
              {level2Candidates.length === 0 ? (
                <p className="text-xs text-[#4A4A46]">
                  В активном составе нет сотрудников на уровне 2 по этой
                  компетенции.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {level2Candidates.map((emp) => (
                    <Badge
                      key={emp.id}
                      variant="outline"
                      className="border-[#E5E5E3] bg-[#F7F7F6] px-2.5 py-1 text-xs font-medium text-[#1D1D1B]"
                    >
                      {emp.name} ({emp.grade})
                    </Badge>
                  ))}
                </div>
              )}
            </section>
          ) : (
            <p className="rounded-md border border-[#E5E5E3] bg-[#F7F7F6] p-3 text-xs text-[#4A4A46]">
              В режиме сотрудника показан только справочник носителей уровня
              3-4 для консультаций; оценки коллег ниже 3 и статус их калибровки
              скрыты правилами приватности.
            </p>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
