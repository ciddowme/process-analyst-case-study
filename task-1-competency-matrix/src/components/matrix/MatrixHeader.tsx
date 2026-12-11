import {
  Download,
  FileText,
  Printer,
  RotateCcw,
  ScrollText,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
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
import type { Employee, RoleMode } from "@/domain/schema";

export type AppTab = "matrix" | "methodology" | "ai_log";

interface MatrixHeaderProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  roleMode: RoleMode;
  onRoleModeChange: (roleMode: RoleMode) => void;
  viewerEmployeeId: string;
  onViewerEmployeeChange: (employeeId: string) => void;
  employees: readonly Employee[];
  onReset: () => void;
  onExportJson: () => void;
  onExportCsv: () => void;
  onPrintMethodology: () => void;
}

export function MatrixHeader({
  activeTab,
  onTabChange,
  roleMode,
  onRoleModeChange,
  viewerEmployeeId,
  onViewerEmployeeChange,
  employees,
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

  return (
    <header className="border-b border-[#E5E5E3] bg-white print:hidden">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6">
        {/* Top row: neutral identity + RBAC and export actions */}
        <div className="flex flex-col gap-2 py-2 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 flex-col gap-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base font-semibold tracking-tight text-[#1D1D1B] sm:text-lg">
                Тестовое задание · Процессный аналитик Senior
              </h1>
              <Badge
                variant="outline"
                className="border-[#E5E5E3] bg-[#F7F7F6] text-[11px] font-medium text-[#52524E]"
              >
                Синтетические данные - 10 аналитиков
              </Badge>
            </div>
            <p className="text-xs text-[#52524E]">
              Матрица компетенций команды процессного анализа
            </p>
          </div>

          {activeTab === "matrix" ? (
            <div className="flex flex-wrap items-center gap-1.5 lg:flex-nowrap">
              {/* Segmented RBAC switcher */}
              <div
                role="group"
                aria-label="Переключатель ролей RBAC"
                className="inline-flex shrink-0 items-center rounded-lg border border-[#E5E5E3] bg-[#F7F7F6] p-0.5"
              >
                <button
                  type="button"
                  data-testid="role-manager-btn"
                  aria-pressed={roleMode === "manager"}
                  onClick={() => onRoleModeChange("manager")}
                  className={cn(
                    "inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-xs font-medium transition-colors",
                    roleMode === "manager"
                      ? "bg-white text-[#1D1D1B] shadow-xs"
                      : "text-[#52524E] hover:text-[#1D1D1B]"
                  )}
                >
                  <ShieldCheck className="size-3.5" />
                  Вид руководителя
                </button>
                <button
                  type="button"
                  data-testid="role-employee-btn"
                  aria-pressed={roleMode === "employee"}
                  onClick={() => onRoleModeChange("employee")}
                  className={cn(
                    "inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-xs font-medium transition-colors",
                    roleMode === "employee"
                      ? "bg-white text-[#1D1D1B] shadow-xs"
                      : "text-[#52524E] hover:text-[#1D1D1B]"
                  )}
                >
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
                    className="h-8 w-[216px] shrink-0 border-[#E5E5E3] bg-white text-xs text-[#1D1D1B]"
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

              <div className="flex shrink-0 items-center gap-1.5">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      data-testid="header-reset-btn"
                      onClick={onReset}
                      className="h-8 border-[#E5E5E3] bg-white px-2 text-xs text-[#1D1D1B] hover:bg-[#F7F7F6]"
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
                      variant="outline"
                      size="sm"
                      data-testid="export-json-btn"
                      onClick={onExportJson}
                      className="h-8 border-[#E5E5E3] bg-white px-2 text-xs text-[#1D1D1B] hover:bg-[#F7F7F6]"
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
                      variant="outline"
                      size="sm"
                      data-testid="export-csv-btn"
                      onClick={onExportCsv}
                      className="h-8 border-[#E5E5E3] bg-white px-2 text-xs text-[#1D1D1B] hover:bg-[#F7F7F6]"
                    >
                      <Download className="size-3.5" />
                      CSV
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>{csvTooltipText}</TooltipContent>
                </Tooltip>
              </div>
            </div>
          ) : (
            <div className="flex shrink-0 items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onPrintMethodology}
                className="h-8 border-[#E5E5E3] bg-white text-xs text-[#1D1D1B] hover:bg-[#F7F7F6]"
              >
                <Printer className="size-3.5" />
                Печать / PDF
              </Button>
            </div>
          )}
        </div>

        {/* Bottom row: Swiss thin navigation tabs with strict #E30613 accent ONLY here */}
        <nav
          aria-label="Разделы прототипа"
          className="flex flex-wrap items-center gap-6"
        >
          <button
            type="button"
            data-testid="tab-matrix"
            aria-current={activeTab === "matrix" ? "page" : undefined}
            onClick={() => onTabChange("matrix")}
            className={cn(
              "relative inline-flex items-center gap-1.5 whitespace-nowrap pb-2 pt-0.5 text-sm font-medium transition-colors",
              activeTab === "matrix"
                ? "text-[#1D1D1B]"
                : "text-[#52524E] hover:text-[#1D1D1B]"
            )}
          >
            Матрица компетенций
            {activeTab === "matrix" && (
              <span
                className="absolute inset-x-0 bottom-0 h-[2px] bg-[#E30613]"
                aria-hidden="true"
              />
            )}
          </button>

          <button
            type="button"
            data-testid="tab-methodology"
            aria-current={activeTab === "methodology" ? "page" : undefined}
            onClick={() => onTabChange("methodology")}
            className={cn(
              "relative inline-flex items-center gap-1.5 whitespace-nowrap pb-2 pt-0.5 text-sm font-medium transition-colors",
              activeTab === "methodology"
                ? "text-[#1D1D1B]"
                : "text-[#52524E] hover:text-[#1D1D1B]"
            )}
          >
            <FileText className="size-3.5" />
            Методология и Governance
            {activeTab === "methodology" && (
              <span
                className="absolute inset-x-0 bottom-0 h-[2px] bg-[#E30613]"
                aria-hidden="true"
              />
            )}
          </button>

          <button
            type="button"
            data-testid="tab-ai-log"
            aria-current={activeTab === "ai_log" ? "page" : undefined}
            onClick={() => onTabChange("ai_log")}
            className={cn(
              "relative inline-flex items-center gap-1.5 whitespace-nowrap pb-2 pt-0.5 text-sm font-medium transition-colors",
              activeTab === "ai_log"
                ? "text-[#1D1D1B]"
                : "text-[#52524E] hover:text-[#1D1D1B]"
            )}
          >
            <ScrollText className="size-3.5" />
            AI-лог работы
            {activeTab === "ai_log" && (
              <span
                className="absolute inset-x-0 bottom-0 h-[2px] bg-[#E30613]"
                aria-hidden="true"
              />
            )}
          </button>
        </nav>
      </div>
    </header>
  );
}
