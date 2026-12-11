import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Award,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  FileCheck2,
  HelpCircle,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import {
  buildOneOnOneAgenda,
  getPeerExperts,
  type EmployeeDetail,
  type EmployeeViewerDetail,
} from "@/domain/analytics";
import type { CompetencyId, MatrixDataset, RoleMode } from "@/domain/schema";

interface EmployeeDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dataset: MatrixDataset;
  roleMode: RoleMode;
  excludedEmployeeIds: readonly string[];
  detail: EmployeeDetail | EmployeeViewerDetail | null;
  onSelectCompetency: (competencyId: CompetencyId) => void;
}

function formatRuDate(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}.${parts[1]}.${parts[0]}`;
}

export function EmployeeDrawer({
  open,
  onOpenChange,
  dataset,
  roleMode,
  excludedEmployeeIds,
  detail,
  onSelectCompetency,
}: EmployeeDrawerProps) {
  const [copied, setCopied] = useState(false);
  const [copyUnavailable, setCopyUnavailable] = useState(false);
  const [showAgendaPreview, setShowAgendaPreview] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
    setCopied(false);
    setCopyUnavailable(false);
    setShowAgendaPreview(false);
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
    };
  }, [detail?.employee.id, open]);

  if (!detail) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side="right"
          className="w-full sm:w-[500px] sm:max-w-[500px] data-[side=right]:sm:max-w-[500px]"
        >
          <SheetHeader>
            <SheetTitle>Карточка сотрудника</SheetTitle>
            <SheetDescription>Выберите аналитика в матрице</SheetDescription>
          </SheetHeader>
        </SheetContent>
      </Sheet>
    );
  }

  const { employee } = detail;
  const categoryNameById = new Map(
    dataset.categories.map((cat) => [cat.id, cat.name])
  );
  const competencyNameById = new Map(
    dataset.competencies.map((c) => [c.id, c.name])
  );

  const effectiveExcluded = roleMode === "manager" ? excludedEmployeeIds : [];
  const agendaText = buildOneOnOneAgenda(
    dataset,
    detail,
    roleMode,
    effectiveExcluded
  );
  const gapRows = detail.competencyRows.filter((row) => row.gap >= 1);
  const closedRows = detail.competencyRows.filter((row) => row.gap === 0);

  const growthLevel2Rows = closedRows
    .filter((row) => row.criticality === "core" && row.score === 2)
    .map((row) => ({
      ...row,
      peerExperts: getPeerExperts(
        dataset,
        employee.id,
        row.competencyId,
        effectiveExcluded
      ),
    }));

  const managerPotential =
    roleMode === "manager" && "potentialCalibration" in detail
      ? detail.potentialCalibration
      : null;

  const showPotentialBlock =
    managerPotential !== null &&
    (managerPotential.status === "calibration_candidate" ||
      managerPotential.status === "blocked_stale");

  const handleCopyAgenda = async () => {
    setCopyUnavailable(false);
    try {
      if (typeof navigator === "undefined" || !navigator.clipboard?.writeText) {
        throw new Error("Clipboard API unavailable");
      }
      await navigator.clipboard.writeText(agendaText);
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
        copyTimerRef.current = null;
      }, 2200);
    } catch {
      setCopied(false);
      setCopyUnavailable(true);
      setShowAgendaPreview(true);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        data-testid="employee-drawer"
        className="w-full overflow-y-auto bg-white p-0 sm:w-[500px] sm:max-w-[500px] data-[side=right]:sm:max-w-[500px]"
      >
        {/* Minimal editorial header */}
        <SheetHeader className="border-b border-[#EAEAEA] bg-white px-5 py-4 pr-12">
          <div className="flex flex-wrap items-baseline gap-2">
            <SheetTitle className="text-lg font-semibold tracking-tight text-[#111827]">
              {employee.name}
            </SheetTitle>
            <span className="text-[13px] font-medium text-[#4B5563] tabular-nums">
              {employee.grade} · {employee.tenureYears} г.
            </span>
            {detail.excluded && (
              <span className="rounded bg-[#FEF3C7] px-1.5 py-0.5 text-xs font-medium text-[#92400E]">
                Вне расчета
              </span>
            )}
          </div>

          <SheetDescription className="text-[13px] leading-relaxed text-[#374151]">
            <span className="font-medium text-[#4B5563]">Фокус:</span>{" "}
            {employee.focusArea}
          </SheetDescription>

          {/* Single clean status line instead of 5 competing pills */}
          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-[#4B5563] tabular-nums">
            <span className="font-medium text-[#111827]">
              Ядро {detail.coreClosedCount}/{detail.coreTotalCount}
            </span>
            <span className="text-[#D1D5DB]">·</span>
            {detail.aiCalibrationStale ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="inline-flex cursor-help items-center gap-1 rounded bg-[#FEF3C7] px-1.5 py-0.5 text-xs font-medium text-[#92400E]">
                    <Clock className="size-3" />
                    Перекалибровка AI &gt;180 дн.
                    <HelpCircle className="size-3 shrink-0" />
                  </span>
                </TooltipTrigger>
                <TooltipContent>
                  Навыки работы с ИИ-инструментами перепроверяют каждые 180 дней, потому что практики и политики быстро обновляются.
                </TooltipContent>
              </Tooltip>
            ) : (
              <span>AI-калибровка актуальна</span>
            )}
            <span className="text-[#D1D5DB]">·</span>
            <span className="whitespace-nowrap">
              {detail.standardCalibrationStale ? (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span className="inline-flex cursor-help items-center gap-1 rounded bg-[#FEE2E2] px-1.5 py-0.5 text-xs font-medium text-[#991B1B]">
                      <Clock className="size-3" />
                      Базовая &gt;365 дн.
                      <HelpCircle className="size-3 shrink-0" />
                    </span>
                  </TooltipTrigger>
                  <TooltipContent>
                    Годовая калибровка грейда просрочена (старше 365 дней): нужно подтвердить актуальность оценок по артефактам.
                  </TooltipContent>
                </Tooltip>
              ) : (
                <span>Базовая (12 мес.) ок</span>
              )}{" "}
              <span className="text-[#D1D5DB]">·</span>{" "}
              <span>{formatRuDate(employee.lastCalibrationDate)}</span>
            </span>
          </div>

          {showPotentialBlock && managerPotential.nextGrade && (
            <div
              data-testid="drawer-potential-block"
              className="mt-2.5 flex flex-col gap-1 border-l-2 border-[#27272A] pl-3 text-[13px]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium text-[#111827]">
                  Калибровка потенциала:
                </span>
                {detail.excluded ? (
                  <span className="text-xs font-medium text-[#4B5563]">
                    Снят на время What-If исключения
                  </span>
                ) : managerPotential.status === "calibration_candidate" ? (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span className="inline-flex cursor-help items-center gap-1 rounded border border-[#E4E4E7] bg-[#F4F4F5] px-1.5 py-0.5 text-xs font-semibold text-[#18181B]">
                        <Award className="size-3" />
                        Кандидат на {managerPotential.nextGrade}
                        <HelpCircle className="size-3 text-[#71717A]" />
                      </span>
                    </TooltipTrigger>
                    <TooltipContent>
                      Профиль по оценкам и срокам подтверждения соответствует целевой планке {managerPotential.nextGrade}.
                    </TooltipContent>
                  </Tooltip>
                ) : (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span className="inline-flex cursor-help items-center gap-1 rounded bg-[#FEF3C7] px-1.5 py-0.5 text-xs font-medium text-[#92400E]">
                        Блок TTL (на {managerPotential.nextGrade})
                        <HelpCircle className="size-3 shrink-0" />
                      </span>
                    </TooltipTrigger>
                    <TooltipContent>
                      Переход на {managerPotential.nextGrade} заблокирован: часть оценок устарела по сроку действия (TTL) и требует перекалибровки.
                    </TooltipContent>
                  </Tooltip>
                )}
              </div>
              <p className="text-xs text-[#4B5563]">
                Не дает автоматического повышения без бизнес-результата и ФОТ.
              </p>
            </div>
          )}
        </SheetHeader>

        <div className="flex flex-col gap-5 p-5">
          {/* Compact 1-on-1 action strip (collapsed preview by default so bars sit at top) */}
          <div className="flex flex-col gap-2 border-b border-[#EAEAEA] pb-4">
            <div className="flex flex-wrap items-center justify-start gap-2">
              <Button
                type="button"
                size="sm"
                data-testid="copy-agenda-btn"
                onClick={handleCopyAgenda}
                className="h-8 min-w-[235px] border border-[#18181B] bg-gradient-to-b from-[#27272A] to-[#18181B] text-[12.5px] font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_1px_2px_rgba(9,9,11,0.16)] hover:from-[#323236] hover:to-[#1F1F23]"
              >
                <AnimatePresence mode="wait" initial={false}>
                  {copied ? (
                    <motion.span
                      key="copied"
                      initial={{ opacity: 0, scale: 0.92 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.92 }}
                      transition={{ duration: 0.14 }}
                      className="inline-flex items-center gap-1.5"
                    >
                      <Check className="size-3.5 text-[#4ADE80]" />
                      Скопировано
                    </motion.span>
                  ) : (
                    <motion.span
                      key="copy"
                      initial={{ opacity: 0, scale: 0.92 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.92 }}
                      transition={{ duration: 0.14 }}
                      className="inline-flex items-center gap-1.5"
                    >
                      <Copy className="size-3.5" />
                      Скопировать повестку 1-on-1
                    </motion.span>
                  )}
                </AnimatePresence>
              </Button>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                data-testid="toggle-agenda-preview-btn"
                onClick={() => setShowAgendaPreview((prev) => !prev)}
                className="h-8 px-2.5 text-[12.5px] text-[#4B5563] hover:bg-[#F4F4F5] hover:text-[#111827]"
              >
                {showAgendaPreview ? (
                  <>
                    Скрыть текст
                    <ChevronUp className="size-3.5" />
                  </>
                ) : (
                  <>
                    Предпросмотр
                    <ChevronDown className="size-3.5" />
                  </>
                )}
              </Button>
            </div>

            {copyUnavailable && (
              <p
                data-testid="copy-agenda-fallback-note"
                className="text-[11px] font-medium text-[#92400E]"
              >
                Буфер обмена недоступен - скопируйте текст ниже вручную
              </p>
            )}

            <AnimatePresence initial={false}>
              {showAgendaPreview && (
                <motion.pre
                  key="agenda-preview"
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
                  data-testid="agenda-preview"
                  className="max-h-52 overflow-y-auto rounded-md border border-[#EAEAEA] bg-[#FAFAFA] p-3 font-sans text-xs leading-relaxed whitespace-pre-wrap text-[#111827]"
                >
                  {agendaText}
                </motion.pre>
              )}
            </AnimatePresence>
          </div>

          {/* Priority gap competencies (Visual Fact vs Target FIRST) */}
          <section
            aria-label="Факт vs Цель по разрывам"
            className="flex flex-col gap-3"
          >
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-[15px] font-semibold text-[#111827]">
                Факт vs Цель: разрывы ({gapRows.length})
              </h3>
              <span className="text-xs text-[#4B5563]">
                Шкала 0-4 · метка = цель
              </span>
            </div>

            {gapRows.length === 0 ? (
              <p className="rounded-md bg-[#F4F4F5] px-3 py-2.5 text-[13px] font-medium text-[#18181B]">
                Все компетенции текущего грейда закрыты без разрывов.
              </p>
            ) : (
              <div className="flex flex-col divide-y divide-[#EAEAEA] border-y border-[#EAEAEA]">
                {gapRows.map((row) => {
                  const factRatio = row.score / 4;
                  const targetPercent = (row.target / 4) * 100;
                  const isCoreCritical =
                    row.criticality === "core" && row.gap >= 2;

                  return (
                    <div
                      key={row.competencyId}
                      className="flex flex-col gap-2 py-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <button
                            type="button"
                            onClick={() => onSelectCompetency(row.competencyId)}
                            className="text-left text-[13px] font-medium leading-snug text-[#111827] underline-offset-2 hover:text-[#09090B] hover:underline focus-visible:ring-2 focus-visible:ring-[#18181B]/25"
                            title="Открыть шкалу BARS 0-4 по компетенции"
                          >
                            {row.competencyName}
                          </button>
                          <div className="text-xs text-[#4B5563]">
                            {categoryNameById.get(row.categoryId)} ·{" "}
                            {row.criticality === "core"
                              ? "Ядро"
                              : "Специализация"}{" "}
                            ·{" "}
                            <span
                              className={
                                row.isStale ? "font-medium text-[#92400E]" : ""
                              }
                            >
                              TTL {row.ttlMonths} мес.
                              {row.isStale ? " (просрочен)" : ""}
                            </span>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5 whitespace-nowrap tabular-nums">
                          <span className="text-[13px] font-medium text-[#111827]">
                            {row.score} / {row.target}
                          </span>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span
                                className={cn(
                                  "inline-flex cursor-help items-center gap-0.5 rounded px-1.5 py-0.5 text-xs leading-none font-semibold",
                                  isCoreCritical
                                    ? "bg-[#FEE2E2] text-[#991B1B]"
                                    : "bg-[#FEF3C7] text-[#92400E]"
                                )}
                              >
                                -{row.gap}
                                <HelpCircle className="size-2.5 shrink-0" />
                              </span>
                            </TooltipTrigger>
                            <TooltipContent>
                              {isCoreCritical
                                ? `Критический разрыв: оценка ${row.score} на ${row.gap} ступ. ниже цели грейда (${row.target}) по обязательной компетенции Ядра.`
                                : `Разрыв ${row.gap} ступ.: текущий уровень ${row.score}, целевая планка для текущего грейда ${row.target}.`}
                            </TooltipContent>
                          </Tooltip>
                        </div>
                      </div>

                      {/* GPU-composited scaleX animated Fact vs Target bar */}
                      <div className="relative h-2 w-full">
                        <div className="h-full w-full overflow-hidden rounded-full bg-[#F3F4F6]">
                          <motion.div
                            initial={{ scaleX: 0 }}
                            animate={{ scaleX: factRatio }}
                            transition={{
                              duration: 0.34,
                              ease: [0.23, 1, 0.32, 1],
                            }}
                            className={cn(
                              "h-full w-full origin-left rounded-full",
                              isCoreCritical ? "bg-[#DC2626]" : "bg-gradient-to-r from-[#3F3F46] to-[#18181B]"
                            )}
                          />
                        </div>
                        <div
                          title={`Цель грейда: ${row.target}`}
                          className="absolute -top-0.5 -bottom-0.5 z-10 w-0.5 rounded-xs bg-[#111827] ring-1 ring-white"
                          style={{ left: `calc(${targetPercent}% - 1px)` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Level 3-4 peers for exchange of experience */}
          <section
            aria-label="Коллеги уровня 3-4 для обмена опытом"
            className="flex flex-col gap-2.5"
          >
            <h3 className="flex items-center gap-1.5 text-[15px] font-semibold text-[#111827]">
              <Users className="size-4 text-[#4B5563]" />
              Коллеги уровня 3-4 для обмена опытом
            </h3>

            {gapRows.length === 0 && growthLevel2Rows.length === 0 ? (
              <p className="text-[13px] text-[#4B5563]">
                Все компетенции текущего грейда закрыты без разрывов, и все
                компетенции Ядра находятся на уровне 3+.
              </p>
            ) : (
              <div className="flex flex-col gap-2.5">
                {gapRows.map((row) => (
                  <div
                    key={row.competencyId}
                    className="flex flex-col gap-1 border-b border-[#F3F4F6] pb-2.5 text-[13px] last:border-b-0"
                  >
                    <div className="font-medium text-[#111827]">
                      <button
                        type="button"
                        onClick={() => onSelectCompetency(row.competencyId)}
                        className="text-left underline-offset-2 hover:text-[#09090B] hover:underline"
                      >
                        {row.competencyName}
                      </button>{" "}
                      <span className="text-xs text-[#4B5563]">
                        (разрыв -{row.gap})
                      </span>
                    </div>
                    <div className="text-[#374151]">
                      {row.peerExperts.length > 0 ? (
                        <p className="leading-relaxed text-[#374151]">
                          {row.peerExperts
                            .map((peer) =>
                              roleMode === "manager"
                                ? `${peer.name} (${peer.score})`
                                : peer.name
                            )
                            .join(" · ")}
                        </p>
                      ) : (
                        <span className="font-medium text-[#92400E]">
                          Нет доступных носителей уровня 3+ в активном составе
                        </span>
                      )}
                    </div>
                  </div>
                ))}

                {growthLevel2Rows.length > 0 && (
                  <div className="mt-1 flex flex-col gap-2 border-t border-[#EAEAEA] pt-3">
                    <h4 className="text-[13px] font-semibold text-[#111827]">
                      Зоны роста на уровень 3 (коллеги 3-4)
                    </h4>
                    {growthLevel2Rows.map((row) => (
                      <div
                        key={row.competencyId}
                        className="flex flex-col gap-0.5 text-[13px]"
                      >
                        <div className="font-medium text-[#111827]">
                          <button
                            type="button"
                            onClick={() => onSelectCompetency(row.competencyId)}
                            className="text-left underline-offset-2 hover:text-[#09090B] hover:underline"
                          >
                            {row.competencyName}
                          </button>{" "}
                          <span className="text-xs text-[#4B5563]">
                            (рост с {row.score} до 3)
                          </span>
                        </div>
                        <div className="text-[#374151]">
                          {row.peerExperts.length > 0 ? (
                            <p className="leading-relaxed text-[#374151]">
                              {row.peerExperts
                                .map((peer) =>
                                  roleMode === "manager"
                                    ? `${peer.name} (${peer.score})`
                                    : peer.name
                                )
                                .join(" · ")}
                            </p>
                          ) : (
                            <span className="font-medium text-[#92400E]">
                              Нет доступных носителей уровня 3+ в активном составе
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Compact closed competencies (Gap 0) */}
          {closedRows.length > 0 && (
            <section
              aria-label="Закрытые компетенции без разрыва"
              className="flex flex-col gap-2 border-t border-[#EAEAEA] pt-4"
            >
              <h3 className="text-[15px] font-semibold text-[#111827]">
                Закрытые компетенции ({closedRows.length})
              </h3>

              <div className="flex flex-col divide-y divide-[#F3F4F6]">
                {closedRows.map((row) => {
                  const factRatio = row.score / 4;
                  const targetPercent = (row.target / 4) * 100;
                  const aboveTarget = row.score - row.target;

                  return (
                    <div
                      key={row.competencyId}
                      className="flex flex-col gap-1.5 py-2.5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => onSelectCompetency(row.competencyId)}
                            className="text-left text-[13px] font-medium leading-snug text-[#111827] underline-offset-2 hover:text-[#09090B] hover:underline"
                          >
                            {row.competencyName}
                          </button>
                          <div className="text-xs text-[#4B5563]">
                            {row.criticality === "core" ? "Ядро" : "Специализация"}
                            {row.isStale ? " · TTL просрочен" : ""}
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5 whitespace-nowrap tabular-nums">
                          <span className="text-[13px] font-medium text-[#111827]">
                            {row.score} / {row.target}
                          </span>
                          {aboveTarget > 0 ? (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <span className="inline-flex cursor-help items-center gap-0.5 rounded border border-[#E4E4E7] bg-[#F4F4F5] px-1.5 py-0.5 text-xs font-semibold text-[#18181B]">
                                  +{aboveTarget}
                                  <HelpCircle className="size-2.5 text-[#71717A]" />
                                </span>
                              </TooltipTrigger>
                              <TooltipContent>
                                Оценка {row.score} на {aboveTarget} ступ. выше целевого уровня текущего грейда ({row.target}).
                              </TooltipContent>
                            </Tooltip>
                          ) : (
                            <span className="text-xs text-[#4B5563]">
                              В норме
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="relative h-1.5 w-full">
                        <div className="h-full w-full overflow-hidden rounded-full bg-[#F3F4F6]">
                          <div
                            className="bar-fill-transition h-full w-full rounded-full bg-gradient-to-r from-[#3F3F46] to-[#18181B]"
                            style={{ transform: `scaleX(${factRatio})` }}
                          />
                        </div>
                        <div
                          title={`Цель грейда: ${row.target}`}
                          className="absolute -top-0.5 -bottom-0.5 z-10 w-0.5 rounded-xs bg-[#111827] ring-1 ring-white"
                          style={{ left: `calc(${targetPercent}% - 1px)` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Confirming artifacts */}
          <section
            aria-label="Ключевые подтверждающие артефакты"
            className="flex flex-col gap-2 border-t border-[#EAEAEA] pt-4"
          >
            <h3 className="flex items-center gap-1.5 text-[15px] font-semibold text-[#111827]">
              <FileCheck2 className="size-4 text-[#4B5563]" />
              Подтверждающие артефакты ({detail.artifacts.length})
            </h3>

            <div className="flex flex-col divide-y divide-[#F3F4F6]">
              {detail.artifacts.map((art) => (
                <div key={art.id} className="py-2 text-[13px]">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-medium text-[#111827]">
                      {art.title}
                    </span>
                    <span className="shrink-0 text-xs text-[#4B5563] tabular-nums">
                      {formatRuDate(art.date)}
                    </span>
                  </div>
                  <div className="mt-0.5 text-xs text-[#4B5563]">
                    {art.type} ·{" "}
                    {art.competencyIds
                      .map((compId) => competencyNameById.get(compId) ?? compId)
                      .join(", ")}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <p className="border-t border-[#EAEAEA] pt-3 text-xs text-[#4B5563]">
            Используется для 1-on-1, развития и калибровки, а не для депремирования.
          </p>
        </div>
      </SheetContent>
    </Sheet>
  );
}
