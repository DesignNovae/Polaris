import { getContent } from "@/lib/content";
import { rankScholarshipList, type DegreeLevel, type RankedScholarship, type RawScholarship } from "./scholarship-rank";

// The ranking itself is pure and lives in ./scholarship-rank so the public
// demo can run it in the browser; this module adds the database read.
export * from "./scholarship-rank";

export async function rankScholarships(
  country: string,
  gapAnnualBdt: number,
  degree?: DegreeLevel,
  limit = 6,
): Promise<RankedScholarship[]> {
  const items = (await getContent("scholarships")) as unknown as RawScholarship[];
  return rankScholarshipList(items, country, gapAnnualBdt, degree, limit);
}
