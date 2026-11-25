import { HabitsPage } from "@/components/habits/habits-page";
import { pageMetadata } from "@/lib/page-metadata";

export const metadata = pageMetadata("habit");

export default function HabitPage() {
  return <HabitsPage />;
}
