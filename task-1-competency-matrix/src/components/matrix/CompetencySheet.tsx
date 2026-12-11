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
        <SheetHeader className="border-b border-[#EAEAEA] bg-white px-5 py-4 pr-12">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-[#6B7280]">
            <span>{category?.name}</span>
            <span>·</span>
            <span
              className={
                competency.criticality === "core"
                  ? "text-[#111827]"
                  : "text-[#27272A]"
              }
            >
              {competency.criticality === "core" ? "Ядро" : "Специализация"}
            </span>
            <span>·</span>
            <span>TTL {competency.ttlMonths} мес.</span>
          </div>

          <SheetTitle className="mt-1 text-lg font-semibold tracking-tight text-[#111827]">
            {competency.name}
          </SheetTitle>

          <SheetDescription className="text-xs text-[#4B5563] tabular-nums">
            Цели: Middle {competency.targets.Middle} · Senior{" "}
            {competency.targets.Senior} · Lead {competency.targets.Lead}
          </SheetDescription>
        </SheetHeader>

        <div className="flex flex-col gap-5 p-5">
          {/* Vacancy traceability and verifiable artifacts */}
          <section className="flex flex-col gap-3 border-b border-[#EAEAEA] pb-4 text-[13px]">
            <div>
              <h3 className="font-semibold text-[#111827]">
                Трассировка к вакансии
              </h3>
              <p className="mt-1 leading-relaxed text-[#374151]">
                {competency.vacancyTraceability}
              </p>
            </div>

            <div className="pt-1">
              <h3 className="flex items-center gap-1.5 font-semibold text-[#111827]">
                <FileCheck2 className="size-3.5 text-[#4B5563]" />
                Проверяемые артефакты для уровня 2-4
              </h3>
              <p className="mt-1 leading-relaxed text-[#374151]">
                {competency.verifiableArtifacts}
              </p>
            </div>
          </section>

          {/* Behavioral BARS 0-4 scale */}
          <section
            aria-label="Поведенческая шкала BARS 0-4"
            className="flex flex-col gap-2.5"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-[15px] font-semibold text-[#111827]">
                Поведенческая шкала BARS (0-4)
              </h3>
              <span className="text-xs text-[#4B5563]">
                {category?.barsKind === "soft"
                  ? "Масштаб влияния: от задачи до компании"
                  : "Уровень 3 = автономное мастерство"}
              </span>
            </div>

            <div className="flex flex-col divide-y divide-[#EAEAEA] border-y border-[#EAEAEA]">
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
                      "flex flex-col gap-1 py-2.5 text-[13px]",
                      isViewerLevel && "bg-[#F4F4F5]/80 px-2"
                    )}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        data-testid={`bars-level-badge-${level}`}
                        className={cn(
                          "inline-flex size-5 shrink-0 items-center justify-center rounded text-xs font-semibold tabular-nums",
                          LEVEL_BADGE_STYLES[level as Score]
                        )}
                      >
                        {level}
                      </span>
                      {softScope && (
                        <span className="font-semibold text-[#111827]">
                          {softScope}
                        </span>
                      )}
                      {matchingTargetGrades.length > 0 && (
                        <span className="rounded border border-[#E4E4E7] bg-[#F4F4F5] px-1.5 py-0.5 text-[11px] font-medium text-[#18181B]">
                          Цель: {matchingTargetGrades.join(", ")}
                        </span>
                      )}
                      {isViewerLevel && (
                        <span className="rounded bg-gradient-to-b from-[#27272A] to-[#18181B] px-1.5 py-0.5 text-[11px] font-semibold text-white">
                          Ваш уровень
                        </span>
                      )}
                    </div>
                    <p className="pl-7 leading-relaxed text-[#374151]">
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
              <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#111827]">
                <Users className="size-4 text-[#6B7280]" />
                {view.roleMode === "manager"
                  ? `Носители уровня 3-4 (Bus Factor: ${carriers.length})`
                  : "Коллеги уровня 3-4 для добровольной консультации"}
              </h3>
              {view.roleMode === "manager" &&
                (!hasActiveEmployees ? (
                  <span className="rounded bg-[#F3F4F6] px-2 py-0.5 text-[11px] font-medium text-[#6B7280]">
                    Нет активных
                  </span>
                ) : (
                  isBusFactorRisk && (
                    <span className="inline-flex items-center gap-1 rounded bg-[#FEE2E2] px-2 py-0.5 text-[11px] font-semibold text-[#991B1B]">
                      <ShieldAlert className="size-3" />
                      Риск Bus Factor
                    </span>
                  )
                ))}
            </div>

            {!hasActiveEmployees ? (
              <p className="text-xs text-[#6B7280]">
                Нет активных сотрудников в расчете - оценка Bus Factor
                приостановлена.
              </p>
            ) : carriers.length === 0 ? (
              <p
                className={cn(
                  "rounded-md p-3 text-xs font-medium",
                  view.roleMode === "manager"
                    ? "bg-[#FEE2E2]/60 text-[#991B1B]"
                    : "bg-[#F3F4F6] text-[#4B5563]"
                )}
              >
                {view.roleMode === "manager"
                  ? "В активном составе нет носителей уровня 3+ (критический риск)."
                  : "Нет доступных коллег уровня 3+ в текущем составе."}
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {carriers.map((emp) => {
                  const compTtlStale = isCalibrationStale(
                    dataset.asOfDate,
                    emp.lastCalibrationDate,
                    competency.ttlMonths
                  );
                  return (
                    <div
                      key={emp.id}
                      className="flex items-center gap-1.5 rounded-md border border-[#E4E4E7] bg-[#F4F4F5] px-2.5 py-1 text-xs text-[#18181B]"
                    >
                      <span className="font-medium">{emp.name}</span>
                      {view.roleMode === "manager" && (
                        <span className="text-[#4B5563]">
                          · уровень {emp.scores[competency.id]}
                        </span>
                      )}
                      {view.roleMode === "manager" && compTtlStale && (
                        <span
                          className="inline-flex items-center gap-0.5 rounded bg-[#FEF3C7] px-1 py-0.5 text-[10px] font-medium text-[#92400E]"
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
              className="flex flex-col gap-2 border-t border-[#EAEAEA] pt-3"
            >
              <h3 className="text-sm font-semibold text-[#111827]">
                Кандидаты уровня 2 на подстраховку ({level2Candidates.length})
              </h3>
              {level2Candidates.length === 0 ? (
                <p className="text-xs text-[#6B7280]">
                  В активном составе нет сотрудников на уровне 2 по этой
                  компетенции.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {level2Candidates.map((emp) => (
                    <Badge
                      key={emp.id}
                      variant="outline"
                      className="border-[#E5E7EB] bg-[#FAFAFA] px-2 py-0.5 text-xs font-medium text-[#111827]"
                    >
                      {emp.name} ({emp.grade})
                    </Badge>
                  ))}
                </div>
              )}
            </section>
          ) : (
            <p className="border-t border-[#EAEAEA] pt-3 text-xs text-[#6B7280]">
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
