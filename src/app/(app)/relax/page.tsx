import { ComingSoon } from "@/components/pages/coming-soon";
import { pageMetadata } from "@/lib/page-metadata";

export const metadata = pageMetadata("relax");

export default function RelaxPage() {
  return <ComingSoon page="relax" />;
}
