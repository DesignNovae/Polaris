import { redirect } from "next/navigation";

/**
 * The first-generation dashboard was replaced by the living roadmap at
 * /roadmap. It still told Free students their roadmap was a Pro feature,
 * which stopped being true, so old links and bookmarks land on the real one.
 */
export default function DashboardPage() {
  redirect("/roadmap");
}
