import type { Score } from "@/domain/schema";

export const LEVEL_BADGE_STYLES: Record<Score, string> = {
  0: "bg-[#FAFAFA] text-[#6B7280] border border-dashed border-[#D1D5DB]",
  1: "bg-[#F3F6FA] text-[#334155] border border-[#E2E8F0]",
  2: "bg-[#DCE8F7] text-[#1E3A5F] border border-[#C2D6EE]",
  3: "bg-[#255384] text-[#FFFFFF] border border-[#1E446D]",
  4: "bg-[#112A46] text-[#FFFFFF] border border-[#0B1E33]",
};
