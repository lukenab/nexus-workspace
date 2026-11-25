import { Suspense } from "react";
import { TodayBoard } from "@/components/plan/today-board";
import { pageMetadata } from "@/lib/page-metadata";

export const metadata = pageMetadata("today");

export default function TodayPage() {
  return (
    // TodayBoard reads ?task= (useSearchParams), which needs a Suspense boundary.
    <Suspense>
      <TodayBoard />
    </Suspense>
  );
}
