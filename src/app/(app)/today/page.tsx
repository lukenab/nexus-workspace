import { ComingSoon } from "@/components/pages/coming-soon";
import { pageMetadata } from "@/lib/page-metadata";

export const metadata = pageMetadata("today");

export default function TodayPage() {
  return <ComingSoon page="today" />;
}
