import { PlanBoard } from "@/components/plan/plan-board";
import { pageMetadata } from "@/lib/page-metadata";

export const metadata = pageMetadata("plan");

export default function PlanPage() {
  return <PlanBoard />;
}
