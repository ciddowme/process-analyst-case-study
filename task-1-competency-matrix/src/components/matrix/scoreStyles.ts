import type { Score } from "@/domain/schema";

export const LEVEL_BADGE_STYLES: Record<Score, string> = {
  0: "bg-[#FAFAFA] text-[#63636B] border border-dashed border-[#D4D4D8]",
  1: "bg-[#F3ECE4] text-[#6B472E] border border-[#DECDBB]",
  2: "bg-[#F7E4AA] text-[#634003] border border-[#DFBE66]",
  3: "bars-level-3",
  4: "bars-level-4",
};

export const GAP_MINOR_PILL_STYLE =
  "bg-white text-[#7C4A03] border border-[#D97706] shadow-[0_0.5px_1px_rgba(0,0,0,0.06)]";

export const GAP_CRITICAL_PILL_STYLE =
  "bg-[#C81E1E] text-white border border-[#991B1B]";
