import type { RubricItem } from "@/lib/agents/types";

export function groundedAverage(items: RubricItem[]): { count: number; total: number; average: number | null } {
  const grounded = items.filter((item) => item.verified);
  if (grounded.length === 0) return { count: 0, total: items.length, average: null };
  const sum = grounded.reduce((total, item) => total + item.score, 0);
  return {
    count: grounded.length,
    total: items.length,
    average: Math.round((sum / grounded.length) * 10) / 10,
  };
}
