import { useEffect, useRef, useState } from "react";
import {
  Award,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  FileCheck2,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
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

  // Growth zones on level 3: core competencies where current score === 2 and target is already met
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
      setShowAgendaPreview(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
        copyTimerRef.current = null;
      }, 2500);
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
        <SheetHeader className="border-b border-[#E5E5E3] bg-[#F7F7F6] px-5 py-4 pr-12">
          <div className="flex flex-wrap items-center gap-2">
            <SheetTitle className="text-lg font-semibold text-[#1D1D1B]">
              {employee.name}
            </SheetTitle>
            <Badge
              variant="outline"
              className="border-[#E5E5E3] bg-white text-xs font-medium text-[#1D1D1B]"
            >
              {employee.grade}
            </Badge>
            <Badge
              variant="outline"
              className="border-[#E5E5E3] bg-white text-xs text-[#4A4A46]"
            >
              Стаж: {employee.tenureYears} г.
            </Badge>
            {detail.excluded && (
              <Badge className="border border-[#D97706] bg-[#FEF3C7] text-xs text-[#78350F] hover:bg-[#FEF3C7]">
                Вне расчета (What-If)
              </Badge>
            )}
          </div>

          <SheetDescription className="text-xs leading-relaxed text-[#4A4A46]">
            {employee.focusArea}
          </SheetDescription>

          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Badge className="border border-[#B0CCE9] bg-[#E8EFF7] text-xs font-medium text-[#132B4A] hover:bg-[#E8EFF7]">
              Ядро: {detail.coreClosedCount} из {detail.coreTotalCount} закрыто
            </Badge>

            {detail.aiCalibrationStale ? (
              <Badge className="border border-[#D97706] bg-[#FEF3C7] text-xs font-medium text-[#78350F] hover:bg-[#FEF3C7]">
                <Clock className="size-3" />
                Перекалибровка AI &gt;180 дн.
              </Badge>
            ) : (
              <Badge
                variant="outline"
                className="border-[#E5E5E3] bg-white text-xs text-[#4A4A46]"
              >
                <ShieldCheck className="size-3 text-[#2C5985]" />
                AI-калибровка: Актуальна
              </Badge>
            )}

            {detail.standardCalibrationStale ? (
              <Badge className="border border-[#B91C1C] bg-[#FEE2E2] text-xs font-medium text-[#7F1D1D] hover:bg-[#FEE2E2]">
                <Clock className="size-3" />
                Базовая (12 мес.) &gt;365 дн.
              </Badge>
            ) : (
              <Badge
                variant="outline"
                className="border-[#E5E5E3] bg-white text-xs text-[#4A4A46]"
              >
                <ShieldCheck className="size-3 text-[#2C5985]" />
                Базовая (12 мес.): Актуальна
              </Badge>
            )}

            <span className="text-[11px] text-[#4A4A46]">
              Калибровка: {formatRuDate(employee.lastCalibrationDate)}
            </span>
          </div>

          {showPotentialBlock && managerPotential.nextGrade && (
            <div
              data-testid="drawer-potential-block"
              className="mt-2 rounded-md border border-[#E5E5E3] bg-white p-2.5 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium text-[#1D1D1B]">
                  Калибровка потенциала (для руководителя):
                </span>
                {detail.excluded ? (
                  <Badge
                    variant="outline"
                    className="border-[#E5E5E3] bg-[#F7F7F6] text-[#4A4A46]"
                  >
                    Снят на время What-If исключения
                  </Badge>
                ) : managerPotential.status === "calibration_candidate" ? (
                  <Badge className="border border-[#2C5985] bg-[#E8EFF7] text-[#132B4A] hover:bg-[#E8EFF7]">
                    <Award className="size-3" />
                    Кандидат ({employee.grade} -&gt; {managerPotential.nextGrade})
                  </Badge>
                ) : (
                  <Badge className="border border-[#D97706] bg-[#FEF3C7] text-[#78350F] hover:bg-[#FEF3C7]">
                    Заблокировано TTL ({employee.grade} -&gt;{" "}
                    {managerPotential.nextGrade})
                  </Badge>
                )}
              </div>
              <p className="mt-1 text-[11px] text-[#4A4A46]">
                Только повод для калибровочной комиссии; не дает автоматического
                повышения без бизнес-результата и бюджета ФОТ.
              </p>
            </div>
          )}
        </SheetHeader>

        <div className="flex flex-col gap-5 p-5">
          {/* 1-on-1 agenda generator */}
          <div className="flex flex-col gap-2 rounded-lg border border-[#E5E5E3] bg-[#F7F7F6] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button
                type="button"
                size="sm"
                data-testid="copy-agenda-btn"
                onClick={handleCopyAgenda}
                className="h-8 bg-[#1D1D1B] text-xs text-white hover:bg-[#1D1D1B]/90"
              >
                {copied ? (
                  <>
                    <Check className="size-3.5" />
                    Скопировано в буфер
                  </>
                ) : (
                  <>
                    <Copy className="size-3.5" />
                    Скопировать черновик повестки 1-on-1
                  </>
                )}
              </Button>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                data-testid="toggle-agenda-preview-btn"
                onClick={() => setShowAgendaPreview((prev) => !prev)}
                className="h-7 px-2 text-xs text-[#4A4A46] hover:bg-white hover:text-[#1D1D1B]"
              >
                {showAgendaPreview ? (
                  <>
                    Скрыть текст
                    <ChevronUp className="size-3.5" />
                  </>
                ) : (
                  <>
                    Предпросмотр повестки
                    <ChevronDown className="size-3.5" />
                  </>
                )}
              </Button>
            </div>

            {copyUnavailable && (
              <p
                data-testid="copy-agenda-fallback-note"
                className="text-[11px] font-medium text-[#78350F]"
              >
                Буфер обмена недоступен - скопируйте текст ниже вручную
              </p>
            )}

            {showAgendaPreview && (
              <pre
                data-testid="agenda-preview"
                className="max-h-56 overflow-y-auto rounded border border-[#E5E5E3] bg-white p-2.5 font-sans text-xs leading-relaxed whitespace-pre-wrap text-[#1D1D1B]"
              >
                {agendaText}
              </pre>
            )}
          </div>

          {/* Priority gap competencies (Fact vs Target) */}
          <section
            aria-label="Факт и Цель по разрывам"
            className="flex flex-col gap-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#1D1D1B]">
                Факт vs Цель: разрывы к грейду ({gapRows.length})
              </h3>
              <span className="text-[11px] text-[#4A4A46]">
                Шкала 0-4 · отметка = цель грейда
              </span>
            </div>

            {gapRows.length === 0 ? (
              <p className="rounded-md border border-[#B0CCE9] bg-[#E8EFF7]/40 p-3 text-xs font-medium text-[#132B4A]">
                Все компетенции текущего грейда закрыты без разрывов.
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {gapRows.map((row) => {
                  const factPercent = (row.score / 4) * 100;
                  const targetPercent = (row.target / 4) * 100;
                  const isCoreCritical =
                    row.criticality === "core" && row.gap >= 2;

                  return (
                    <div
                      key={row.competencyId}
                      className="flex flex-col gap-1.5 rounded-md border border-[#E5E5E3] bg-white p-2.5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <button
                            type="button"
                            onClick={() => onSelectCompetency(row.competencyId)}
                            className="text-left text-xs font-medium leading-snug text-[#1D1D1B] underline-offset-2 hover:text-[#2C5985] hover:underline focus-visible:ring-2 focus-visible:ring-[#2C5985]"
                            title="Открыть шкалу BARS 0-4 по компетенции"
                          >
                            {row.competencyName}
                          </button>
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#4A4A46]">
                            <span>{categoryNameById.get(row.categoryId)}</span>
                            <span>·</span>
                            <span>
                              {row.criticality === "core"
                                ? "Ядро"
                                : "Специализация"}
                            </span>
                            <span>·</span>
                            <span
                              className={cn(
                                row.isStale ? "font-medium text-[#78350F]" : ""
                              )}
                            >
                              TTL {row.ttlMonths} мес.
                              {row.isStale ? " (просрочен)" : " (актуально)"}
                            </span>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <span className="text-xs font-semibold text-[#1D1D1B]">
                            Факт {row.score} / Цель {row.target}
                          </span>
                          {isCoreCritical ? (
                            <Badge className="border border-[#B91C1C] bg-[#FEE2E2] text-[11px] font-bold text-[#7F1D1D] hover:bg-[#FEE2E2]">
                              -{row.gap}
                            </Badge>
                          ) : (
                            <Badge className="border border-[#D97706] bg-[#FEF3C7] text-[11px] font-semibold text-[#78350F] hover:bg-[#FEF3C7]">
                              -{row.gap}
                            </Badge>
                          )}
                        </div>
                      </div>

                      {/* Horizontal Fact vs Target bar with protruding target tick outside overflow-hidden */}
                      <div className="pt-1">
                        <div className="relative h-2.5 w-full">
                          <div className="h-full w-full overflow-hidden rounded-full bg-[#F4F4F2]">
                            <div
                              className={cn(
                                "bar-fill-transition h-full rounded-full",
                                isCoreCritical ? "bg-[#B91C1C]" : "bg-[#6B93BC]"
                              )}
                              style={{ width: `${factPercent}%` }}
                            />
                          </div>
                          <div
                            title={`Цель грейда: ${row.target}`}
                            className="absolute -top-0.5 -bottom-0.5 z-10 w-1 rounded-xs bg-[#1D1D1B] ring-1 ring-white"
                            style={{ left: `calc(${targetPercent}% - 2px)` }}
                          />
                        </div>
                        <div className="mt-1 flex justify-between font-mono text-[10px] text-[#4A4A46]">
                          <span>0</span>
                          <span>1</span>
                          <span>2</span>
                          <span>3</span>
                          <span>4</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Level 3-4 peers for exchange of experience (ABOVE closed Gap 0 list) */}
          <section
            aria-label="Коллеги уровня 3-4 для обмена опытом"
            className="flex flex-col gap-2.5"
          >
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#1D1D1B]">
              <Users className="size-4 text-[#2C5985]" />
              Коллеги уровня 3-4 для обмена опытом
            </h3>

            {gapRows.length === 0 && growthLevel2Rows.length === 0 ? (
              <p className="rounded-md border border-[#E5E5E3] bg-[#F7F7F6] p-3 text-xs text-[#4A4A46]">
                Все компетенции текущего грейда закрыты без разрывов, и все
                компетенции Ядра находятся на уровне 3+.
              </p>
            ) : (
              <div className="flex flex-col gap-2.5">
                {gapRows.map((row) => (
                  <div
                    key={row.competencyId}
                    className="rounded-md border border-[#E5E5E3] bg-white p-2.5 text-xs"
                  >
                    <div className="font-medium text-[#1D1D1B]">
                      <button
                        type="button"
                        onClick={() => onSelectCompetency(row.competencyId)}
                        className="text-left underline-offset-2 hover:text-[#2C5985] hover:underline"
                      >
                        {row.competencyName}
                      </button>{" "}
                      <span className="text-[#4A4A46]">
                        (разрыв -{row.gap})
                      </span>
                    </div>
                    <div className="mt-1.5 text-[#4A4A46]">
                      {row.peerExperts.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {row.peerExperts.map((peer) => (
                            <Badge
                              key={peer.id}
                              variant="outline"
                              className="border-[#B0CCE9] bg-[#E8EFF7] text-[11px] font-medium text-[#132B4A]"
                            >
                              {roleMode === "manager"
                                ? `${peer.name} (уровень ${peer.score})`
                                : peer.name}
                            </Badge>
                          ))}
                        </div>
                      ) : (
                        <span className="font-medium text-[#78350F]">
                          Нет доступных носителей уровня 3+ в активном составе
                        </span>
                      )}
                    </div>
                  </div>
                ))}

                {growthLevel2Rows.length > 0 && (
                  <div className="flex flex-col gap-2">
                    <h4 className="text-xs font-semibold text-[#132B4A]">
                      Зоны роста на уровень 3 (коллеги 3-4)
                    </h4>
                    {growthLevel2Rows.map((row) => (
                      <div
                        key={row.competencyId}
                        className="rounded-md border border-[#E5E5E3] bg-[#F7F7F6]/60 p-2.5 text-xs"
                      >
                        <div className="font-medium text-[#1D1D1B]">
                          <button
                            type="button"
                            onClick={() => onSelectCompetency(row.competencyId)}
                            className="text-left underline-offset-2 hover:text-[#2C5985] hover:underline"
                          >
                            {row.competencyName}
                          </button>{" "}
                          <span className="text-[#4A4A46]">
                            (уровень {row.score} -&gt; 3)
                          </span>
                        </div>
                        <div className="mt-1.5 text-[#4A4A46]">
                          {row.peerExperts.length > 0 ? (
                            <div className="flex flex-wrap gap-1.5">
                              {row.peerExperts.map((peer) => (
                                <Badge
                                  key={peer.id}
                                  variant="outline"
                                  className="border-[#B0CCE9] bg-[#E8EFF7] text-[11px] font-medium text-[#132B4A]"
                                >
                                  {roleMode === "manager"
                                    ? `${peer.name} (уровень ${peer.score})`
                                    : peer.name}
                                </Badge>
                              ))}
                            </div>
                          ) : (
                            <span className="font-medium text-[#78350F]">
                              Нет доступных носителей уровня 3+ в активном
                              составе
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
              className="flex flex-col gap-2"
            >
              <h3 className="text-sm font-semibold text-[#1D1D1B]">
                Закрытые компетенции текущего грейда ({closedRows.length})
              </h3>

              <div className="flex flex-col divide-y divide-[#E5E5E3] rounded-md border border-[#E5E5E3] bg-white">
                {closedRows.map((row) => {
                  const factPercent = (row.score / 4) * 100;
                  const targetPercent = (row.target / 4) * 100;
                  const aboveTarget = row.score - row.target;

                  return (
                    <div
                      key={row.competencyId}
                      className="flex flex-col gap-1 px-2.5 py-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onSelectCompetency(row.competencyId)}
                            className="text-left text-xs font-medium text-[#1D1D1B] underline-offset-2 hover:text-[#2C5985] hover:underline focus-visible:ring-2 focus-visible:ring-[#2C5985]"
                          >
                            {row.competencyName}
                          </button>
                          <span className="text-[11px] text-[#4A4A46]">
                            ·{" "}
                            {row.criticality === "core"
                              ? "Ядро"
                              : "Спец."}
                            {row.isStale ? " · TTL просрочен" : ""}
                          </span>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <span className="text-xs font-semibold text-[#1D1D1B]">
                            {row.score} / {row.target}
                          </span>
                          {aboveTarget > 0 ? (
                            <Badge className="border border-[#2C5985] bg-[#E8EFF7] text-[11px] font-semibold text-[#132B4A] hover:bg-[#E8EFF7]">
                              Выше цели (+{aboveTarget})
                            </Badge>
                          ) : (
                            <Badge className="border border-[#B0CCE9] bg-[#E8EFF7] text-[11px] font-medium text-[#132B4A] hover:bg-[#E8EFF7]">
                              Цель закрыта
                            </Badge>
                          )}
                        </div>
                      </div>

                      <div className="relative h-1.5 w-full">
                        <div className="h-full w-full overflow-hidden rounded-full bg-[#F4F4F2]">
                          <div
                            className="bar-fill-transition h-full rounded-full bg-[#2C5985]"
                            style={{ width: `${factPercent}%` }}
                          />
                        </div>
                        <div
                          title={`Цель грейда: ${row.target}`}
                          className="absolute -top-0.5 -bottom-0.5 z-10 w-1 rounded-xs bg-[#1D1D1B] ring-1 ring-white"
                          style={{ left: `calc(${targetPercent}% - 2px)` }}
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
            className="flex flex-col gap-2"
          >
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#1D1D1B]">
              <FileCheck2 className="size-4 text-[#2C5985]" />
              Ключевые подтверждающие артефакты ({detail.artifacts.length})
            </h3>

            <div className="flex flex-col gap-2">
              {detail.artifacts.map((art) => (
                <div
                  key={art.id}
                  className="rounded-md border border-[#E5E5E3] bg-white p-2.5 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-medium text-[#1D1D1B]">
                      {art.title}
                    </span>
                    <span className="shrink-0 text-[11px] text-[#4A4A46]">
                      {formatRuDate(art.date)}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] text-[#4A4A46]">
                    Тип: {art.type}
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {art.competencyIds.map((compId) => (
                      <Badge
                        key={compId}
                        variant="outline"
                        className="border-[#E5E5E3] bg-[#F7F7F6] text-[10px] text-[#4A4A46]"
                      >
                        {competencyNameById.get(compId) ?? compId}
                      </Badge>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Calm ethics footer */}
          <p className="rounded-md border border-[#E5E5E3] bg-[#F7F7F6] px-3 py-2 text-xs text-[#4A4A46]">
            Используется для 1-on-1, развития и калибровки, а не для
            депремирования.
          </p>
        </div>
      </SheetContent>
    </Sheet>
  );
}
