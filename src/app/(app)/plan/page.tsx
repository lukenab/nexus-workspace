import { Suspense } from "react";
import { PlanBoard } from "@/components/plan-table/plan-board";
import { pageMetadata } from "@/lib/page-metadata";

export const metadata = pageMetadata("plan");

export default function PlanPage() {
  return (
    // PlanBoard reads ?task= (useSearchParams), which needs a Suspense boundary.
    <Suspense>
      <PlanBoard />
    </Suspense>
  );
}
