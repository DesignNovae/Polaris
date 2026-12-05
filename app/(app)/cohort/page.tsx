import { requireSession } from "@/lib/authz";
import { CohortClient } from "@/components/app/CohortClient";
import { ComingSoon, COMING_SOON_COPY } from "@/components/app/ComingSoon";
import { isComingSoon } from "@/lib/coming-soon";

export const metadata = { title: "Benchmarks" };
export const dynamic = "force-dynamic";

export default async function CohortPage() {
  await requireSession();
  if (isComingSoon("cohort")) {
    return <ComingSoon icon="cohort" backHref="/roadmap" {...COMING_SOON_COPY.cohort} />;
  }
  return <CohortClient />;
}
