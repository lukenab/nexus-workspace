import { ArchivePage } from "@/components/archive/archive-page";
import { pageMetadata } from "@/lib/page-metadata";

export const metadata = pageMetadata("archive");

export default function Page() {
  return <ArchivePage />;
}
