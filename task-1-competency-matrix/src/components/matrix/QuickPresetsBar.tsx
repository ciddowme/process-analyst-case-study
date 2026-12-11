import { AlertTriangle, FileText, Filter, ShieldAlert, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { MatrixFilterState } from "@/domain/schema";

interface QuickPresetsBarProps {
  filterState: MatrixFilterState;
  onShowBusFactorRisks: () => void;
  onRunStressTest: () => void;
  onViewAsEmployeeOneOnOne: () => void;
  onToggleEmployeeGaps: () => void;
  onOpenMyCard: () => void;
}

export function QuickPresetsBar({
  filterState,
  onShowBusFactorRisks,
  onRunStressTest,
  onViewAsEmployeeOneOnOne,
  onToggleEmployeeGaps,
  onOpenMyCard,
}: QuickPresetsBarProps) {
  const isBusFactorPreset =
    filterState.roleMode === "manager" &&
    filterState.activeTrigger === "bus_factor" &&
    filterState.excludedEmployeeIds.length === 0;

  const isStressTestPreset =
    filterState.roleMode === "manager" &&
    filterState.excludedEmployeeIds.length === 1 &&
    filterState.excludedEmployeeIds[0] === "e01";

  const isEmployeeGapsActive =
    filterState.roleMode === "employee" && filterState.gapFilter === "with_gap";

  return (
    <section
      aria-label="Быстрые пресеты проверки"
      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E5E5E3] bg-[#F7F7F6] px-3 py-1.5"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-[#52524E]">
          {filterState.roleMode === "manager"
            ? "Проверить за 30 секунд:"
            : "Быстрые действия:"}
        </span>

        {filterState.roleMode === "manager" ? (
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              data-testid="preset-bus-factor"
              onClick={onShowBusFactorRisks}
              className={cn(
                "h-7 border-[#E5E5E3] bg-white text-xs text-[#1D1D1B] hover:bg-[#FFFFFF]",
                isBusFactorPreset && "border-[#2C5985] bg-[#E8EFF7] text-[#132B4A]"
              )}
            >
              <ShieldAlert className="size-3.5 text-[#92400E]" />
              Показать критические риски (Bus Factor)
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              data-testid="preset-stress-test"
              onClick={onRunStressTest}
              className={cn(
                "h-7 border-[#E5E5E3] bg-white text-xs text-[#1D1D1B] hover:bg-[#FFFFFF]",
                isStressTestPreset && "border-[#B45309] bg-[#FEF3C7] text-[#78350F]"
              )}
            >
              <AlertTriangle className="size-3.5 text-[#B45309]" />
              Стресс-тест: уход ключевого аналитика
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              data-testid="preset-employee-view"
              onClick={onViewAsEmployeeOneOnOne}
              className="h-7 border-[#E5E5E3] bg-white text-xs text-[#1D1D1B] hover:bg-[#FFFFFF]"
            >
              <UserRound className="size-3.5 text-[#2C5985]" />
              Глазами сотрудника (1-on-1)
            </Button>
          </>
        ) : (
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              data-testid="preset-my-gaps"
              onClick={onToggleEmployeeGaps}
              className={cn(
                "h-7 border-[#E5E5E3] bg-white text-xs text-[#1D1D1B] hover:bg-[#FFFFFF]",
                isEmployeeGapsActive &&
                  "border-[#2C5985] bg-[#E8EFF7] text-[#132B4A]"
              )}
            >
              <Filter className="size-3.5 text-[#2C5985]" />
              {isEmployeeGapsActive ? "Показать все компетенции" : "Только мои разрывы"}
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              data-testid="preset-my-card"
              onClick={onOpenMyCard}
              className="h-7 border-[#E5E5E3] bg-white text-xs text-[#1D1D1B] hover:bg-[#FFFFFF]"
            >
              <FileText className="size-3.5 text-[#2C5985]" />
              Моя карточка и повестка 1-on-1
            </Button>
          </>
        )}
      </div>
    </section>
  );
}
