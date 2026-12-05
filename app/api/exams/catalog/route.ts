import type { NextRequest } from "next/server";
import { withErrorHandling } from "@/lib/api/respond";
import { requireActor } from "@/lib/authz";
import { getExamCatalog } from "@/lib/exams/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = withErrorHandling(async (_req: NextRequest) => {
  const user = await requireActor();
  return Response.json(await getExamCatalog(user.id));
});
