import { PlanBoard } from "@/components/plan/plan-board";
import { pageMetadata } from "@/lib/page-metadata";

export const metadata = pageMetadata("today");

export default function TodayPage() {
  return <PlanBoard />;
}
