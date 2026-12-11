import type { Score } from "@/domain/schema";

export const LEVEL_BADGE_STYLES: Record<Score, string> = {
  0: "bg-[#FAFAFA] text-[#71717A] border border-dashed border-[#D4D4D8]",
  1: "bg-[#FEF3D6] text-[#8A4B08] border border-[#F5D08A]",
  2: "bg-[#E6F2EB] text-[#1F513F] border border-[#B8DEC7]",
  3: "bars-level-3",
  4: "bars-level-4",
};
