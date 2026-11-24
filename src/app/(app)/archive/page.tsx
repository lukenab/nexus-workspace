import { ComingSoon } from "@/components/pages/coming-soon";
import { pageMetadata } from "@/lib/page-metadata";

export const metadata = pageMetadata("archive");

export default function ArchivePage() {
  return <ComingSoon page="archive" />;
}
