/**
 * GET /api/exams/practice/attempts
 *
 * The student's saved AI practice history: graded objective sets and
 * submitted IELTS writing tasks, newest first, so any result can be reopened.
 */

import { withErrorHandling } from "@/lib/api/respond";
import { requireSession } from "@/lib/authz";
import { listPracticeAttempts } from "@/lib/exams/practice-generation";
import { listWritingAttempts } from "@/lib/exams/writing-practice";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = withErrorHandling(async () => {
  const user = await requireSession();
  const [objective, writing] = await Promise.all([
    listPracticeAttempts(user.id, 40),
    listWritingAttempts(user.id, 20),
  ]);
  return Response.json({ objective, writing });
});
