import { LearnPage } from "@/components/learn/learn-page";
import { pageMetadata } from "@/lib/page-metadata";

export const metadata = pageMetadata("learn");

export default function Page() {
  return <LearnPage />;
}
