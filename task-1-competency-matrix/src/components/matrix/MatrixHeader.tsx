import {
  ArrowLeft,
  Download,
  FileText,
  HelpCircle,
  Printer,
  RotateCcw,
  ScrollText,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { motion } from "motion/react";
import { Button } from "@/components/ui/button";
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
import type { RbacView } from "@/domain/analytics";
import type { Employee, RoleMode, TriggerFilter } from "@/domain/schema";

export type AppTab = "matrix" | "methodology" | "ai_log";

interface MatrixHeaderProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  roleMode: RoleMode;
  onRoleModeChange: (roleMode: RoleMode) => void;
  viewerEmployeeId: string;
  onViewerEmployeeChange: (employeeId: string) => void;
  employees: readonly Employee[];
  view: RbacView;
  asOfDate: string;
  activeTrigger: TriggerFilter;
  onClearTrigger: () => void;
  onReset: () => void;
  onExportJson: () => void;
  onExportCsv: () => void;
  onPrintMethodology: () => void;
}

function formatRuDate(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}.${parts[1]}.${parts[0]}`;
}

export function MatrixHeader({
  activeTab,
  onTabChange,
  roleMode,
  onRoleModeChange,
  viewerEmployeeId,
  onViewerEmployeeChange,
  employees,
  view,
  asOfDate,
  activeTrigger,
  onClearTrigger,
  onReset,
  onExportJson,
  onExportCsv,
  onPrintMethodology,
}: MatrixHeaderProps) {
  const jsonTooltipText =
    roleMode === "manager"
      ? "Выгружает структурированный снимок матрицы в JSON по текущей выборке (командные триггеры считаются по полному активному составу)."
      : "Выгружает в JSON только ваш профиль и обезличенную сводку по команде (командные триггеры считаются по полному активному составу).";

  const csvTooltipText =
    roleMode === "manager"
      ? "Безопасный формат для Excel без автопревращения оценок в даты и с защитой от формул (текущая видимая выборка; при пустой таблице выгружается строка метаданных)."
      : "Безопасный формат для Excel без автопревращения оценок в даты и с защитой от формул (только ваш профиль).";

  const renderLiveStatus = () => {
    if (activeTab !== "matrix" || view.roleMode === "employee") return null;

    const { evaluation } = view;
    const staleAiCount = evaluation.staleAiCalibrationEmployeeIds.length;
    const staleStdCount = evaluation.staleStandardCalibrationEmployeeIds.length;
    const hasExclusion = evaluation.activeCount < employees.length;

    return (
      <div
        data-testid="live-summary"
        className="hidden items-center gap-2 text-xs text-[#6B7280] tabular-nums xl:flex"
      >
        {hasExclusion && (
          <>
            <span>
              Активно{" "}
              <strong className="font-medium text-[#111827]">
                {evaluation.activeCount}/{employees.length}
              </strong>
            </span>
            <span className="text-[#D1D5DB]">·</span>
          </>
        )}
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              aria-label="Срок актуальности AI-калибровки"
              className={cn(
                "inline-flex cursor-pointer items-center gap-1 rounded px-0.5 focus-visible:ring-2 focus-visible:ring-[#18181B]/25 focus-visible:outline-none",
                staleAiCount > 0 ? "font-medium text-[#B45309]" : "text-[#4B5563]"
              )}
            >
              AI &gt;180 дн.: {staleAiCount}
              <HelpCircle className="size-3 text-[#6B7280]" aria-hidden="true" />
            </button>
          </TooltipTrigger>
          <TooltipContent>
            Срок годности оценки: навыки по ИИ пересматриваются каждые 6 месяцев, остальные - раз в год.
          </TooltipContent>
        </Tooltip>
        {staleStdCount > 0 && (
          <>
            <span className="text-[#D1D5DB]">·</span>
            <span className="font-medium text-[#DC2626]">
              Баз. &gt;365 дн.: {staleStdCount}
            </span>
          </>
        )}
        <span className="text-[#D1D5DB]">·</span>
        <span>Срез {formatRuDate(asOfDate)}</span>
        {activeTrigger !== "none" && (
          <>
            <span className="text-[#D1D5DB]">·</span>
            <button
              type="button"
              onClick={onClearTrigger}
              className="font-medium text-[#27272A] transition-colors hover:text-[#09090B]"
            >
              Снять фильтр триггера
            </button>
          </>
        )}
      </div>
    );
  };

  return (
    <header className="border-b border-[#EAEAEA] bg-white print:hidden">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6">
        {/* Top row: clean typographic identity + segmented role switch + quiet ghost utilities */}
        <div className="flex flex-col gap-2 py-2.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-center gap-2.5">
            <Tooltip>
              <TooltipTrigger asChild>
                <a
                  href="../"
                  data-testid="back-to-hub-link"
                  aria-label="На главную к списку заданий"
                  className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] text-[#3F3F46] select-none transition-colors hover:border-[#A1A1AA] hover:bg-[#F4F4F5] hover:text-[#18181B] focus-visible:ring-2 focus-visible:ring-[#18181B]/25 focus-visible:outline-none active:scale-[0.97]"
                >
                  <ArrowLeft className="size-4" aria-hidden="true" />
                </a>
              </TooltipTrigger>
              <TooltipContent>На главную к списку заданий</TooltipContent>
            </Tooltip>

            <div className="flex min-w-0 flex-col gap-0.5">
              <h1 className="text-[15px] font-semibold tracking-[-0.015em] text-[#111827] sm:text-base">
                Тестовое задание · Процессный аналитик Senior
              </h1>
              <span className="text-xs text-[#6B7280]">
                Матрица компетенций команды процессного анализа · Синтетические данные - 10 аналитиков
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 lg:flex-nowrap">
              {/* Segmented RBAC switcher with sliding Motion pill */}
              <div
                role="group"
                aria-label="Переключатель ролей RBAC"
                className="relative inline-flex shrink-0 items-center rounded-lg border border-[#E5E7EB] bg-[#F4F4F5] p-0.5"
              >
                <button
                  type="button"
                  data-testid="role-manager-btn"
                  aria-pressed={roleMode === "manager"}
                  onClick={() => onRoleModeChange("manager")}
                  className={cn(
                    "relative z-10 inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors duration-150",
                    roleMode === "manager"
                      ? "text-[#111827]"
                      : "text-[#6B7280] hover:text-[#111827]"
                  )}
                >
                  {roleMode === "manager" && (
                    <motion.span
                      layoutId="role-active-pill"
                      transition={{ type: "spring", duration: 0.28, bounce: 0.08 }}
                      className="absolute inset-0 -z-10 rounded-md bg-white shadow-[0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-black/5"
                    />
                  )}
                  <ShieldCheck className="size-3.5" />
                  Вид руководителя
                </button>

                <button
                  type="button"
                  data-testid="role-employee-btn"
                  aria-pressed={roleMode === "employee"}
                  onClick={() => onRoleModeChange("employee")}
                  className={cn(
                    "relative z-10 inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors duration-150",
                    roleMode === "employee"
                      ? "text-[#111827]"
                      : "text-[#6B7280] hover:text-[#111827]"
                  )}
                >
                  {roleMode === "employee" && (
                    <motion.span
                      layoutId="role-active-pill"
                      transition={{ type: "spring", duration: 0.28, bounce: 0.08 }}
                      className="absolute inset-0 -z-10 rounded-md bg-white shadow-[0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-black/5"
                    />
                  )}
                  <UserCheck className="size-3.5" />
                  Вид сотрудника
                </button>
              </div>

              {roleMode === "employee" && (
                <Select
                  value={viewerEmployeeId}
                  onValueChange={onViewerEmployeeChange}
                >
                  <SelectTrigger
                    size="sm"
                    aria-label="Выбор сотрудника"
                    data-testid="viewer-employee-select"
                    className="h-8 w-[216px] shrink-0 border-[#E5E7EB] bg-white text-xs text-[#111827]"
                  >
                    <SelectValue placeholder="Выберите сотрудника" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectLabel>Аналитики команды</SelectLabel>
                      {employees.map((emp) => (
                        <SelectItem key={emp.id} value={emp.id}>
                          {emp.name} ({emp.grade})
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              )}

              {activeTab === "matrix" ? (
                <div className="flex shrink-0 items-center gap-0.5 border-l border-[#EAEAEA] pl-1.5">
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        data-testid="header-reset-btn"
                        onClick={onReset}
                        className="h-7 px-2 text-xs text-[#6B7280] hover:bg-[#F4F4F5] hover:text-[#111827]"
                      >
                        <RotateCcw className="size-3.5" />
                        Сброс
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>
                      {roleMode === "employee"
                        ? "Сбросить фильтры"
                        : "Сбросить фильтры и вернуть всех сотрудников в расчет"}
                    </TooltipContent>
                  </Tooltip>

                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        data-testid="export-json-btn"
                        onClick={onExportJson}
                        className="h-7 px-2 text-xs text-[#6B7280] hover:bg-[#F4F4F5] hover:text-[#111827]"
                      >
                        <Download className="size-3.5" />
                        JSON
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>{jsonTooltipText}</TooltipContent>
                  </Tooltip>

                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        data-testid="export-csv-btn"
                        onClick={onExportCsv}
                        className="h-7 px-2 text-xs text-[#6B7280] hover:bg-[#F4F4F5] hover:text-[#111827]"
                      >
                        <Download className="size-3.5" />
                        CSV
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>{csvTooltipText}</TooltipContent>
                  </Tooltip>
                </div>
              ) : (
                <div className="flex shrink-0 items-center border-l border-[#EAEAEA] pl-1.5">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={onPrintMethodology}
                    className="h-7 px-2 text-xs text-[#6B7280] hover:bg-[#F4F4F5] hover:text-[#111827]"
                  >
                    <Printer className="size-3.5" />
                    Печать / PDF
                  </Button>
                </div>
              )}
            </div>
        </div>

        {/* Bottom row: Stripe flat text tabs with sliding underline + quiet status right */}
        <div className="flex min-h-[38px] flex-wrap items-center justify-between gap-4">
          <nav
            aria-label="Разделы прототипа"
            className="flex flex-wrap items-center gap-6"
          >
            {(
              [
                { id: "matrix", testId: "tab-matrix", label: "Матрица компетенций", icon: null },
                {
                  id: "methodology",
                  testId: "tab-methodology",
                  label: "Методология и Governance",
                  icon: FileText,
                },
                {
                  id: "ai_log",
                  testId: "tab-ai-log",
                  label: "AI-лог работы",
                  icon: ScrollText,
                },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={tab.testId}
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => onTabChange(tab.id)}
                  className={cn(
                    "relative inline-flex items-center gap-1.5 whitespace-nowrap pb-2.5 pt-1 text-[13px] font-medium transition-colors duration-150",
                    isActive
                      ? "text-[#111827]"
                      : "text-[#6B7280] hover:text-[#111827]"
                  )}
                >
                  {Icon && <Icon className="size-3.5" />}
                  {tab.label}
                  {isActive && (
                    <motion.span
                      layoutId="header-tab-underline"
                      transition={{ type: "spring", duration: 0.28, bounce: 0.08 }}
                      className="absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-[#27272A] to-[#18181B]"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {renderLiveStatus()}
        </div>
      </div>
    </header>
  );
}
