import { ComingSoon } from "@/components/pages/coming-soon";
import { pageMetadata } from "@/lib/page-metadata";

export const metadata = pageMetadata("note");

export default function NotePage() {
  return <ComingSoon page="note" />;
}
