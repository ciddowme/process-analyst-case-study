import type { Score } from "@/domain/schema";

export const LEVEL_BADGE_STYLES: Record<Score, string> = {
  0: "bg-[#FAFAFA] text-[#71717A] border border-dashed border-[#D4D4D8]",
  1: "bg-[#F4F4F5] text-[#3F3F46] border border-[#E4E4E7]",
  2: "bg-[#E4E4E7] text-[#18181B] border border-[#D4D4D8]",
  3: "bars-level-3",
  4: "bars-level-4",
};
