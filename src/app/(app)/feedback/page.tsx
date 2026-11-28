import { FeedbackPage } from "@/components/admin/feedback-page";
import { pageMetadata } from "@/lib/page-metadata";

export const metadata = pageMetadata("feedback");

export default function Page() {
  return <FeedbackPage />;
}
