import { ActionLabClient } from "@/components/app/ActionLabClient";

export const metadata = {
  title: "Action Lab",
  description: "Stress-test decisions, map evidence, practise IELTS and SAT, build routines, and learn from curated videos.",
};

// The root layout's language provider covers this page, so the header's
// English/বাংলা switch changes the Action Lab too.
export default function ActionLabPage() {
  return <ActionLabClient />;
}
