import { desc, lte } from "drizzle-orm";
import { db } from "@/db";
import { salaryHistory, salarySettings } from "@/db/schema";
import { getCurrentMonthIST } from "@/lib/net-worth";

export function getEffectiveMonthStart(): string {
  return `${getCurrentMonthIST()}-01`;
}

export async function getActiveSalaryEntry() {
  const [entry] = await db
    .select({
      effectiveFrom: salaryHistory.effectiveFrom,
      monthlySalary: salaryHistory.monthlySalary,
    })
    .from(salaryHistory)
    .where(lte(salaryHistory.effectiveFrom, getEffectiveMonthStart()))
    .orderBy(desc(salaryHistory.effectiveFrom))
    .limit(1);
  return entry ?? null;
}

export async function syncSalarySettingsFromHistory(): Promise<string | null> {
  const latest = await getActiveSalaryEntry();
  if (!latest) return null;

  await db
    .insert(salarySettings)
    .values({
      singleton: true,
      monthlySalary: latest.monthlySalary,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: salarySettings.singleton,
      set: {
        monthlySalary: latest.monthlySalary,
        updatedAt: new Date(),
      },
    });

  return latest.monthlySalary;
}
