import type { Score } from "@/domain/schema";

export const LEVEL_BADGE_STYLES: Record<Score, string> = {
  0: "bg-[#F4F4F2] text-[#4A4A46] border border-dashed border-[#C7C7C2]",
  1: "bg-[#E8EFF7] text-[#1E3A5F] border border-[#D4E1F0]",
  2: "bg-[#C9DDF2] text-[#132B4A] border border-[#B0CCE9]",
  3: "bg-[#2C5985] text-[#FFFFFF] border border-[#244A70]",
  4: "bg-[#16324F] text-[#FFFFFF] border border-[#0F2338]",
};
