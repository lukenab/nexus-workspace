import { AdminPage } from "@/components/admin/admin-page";
import { pageMetadata } from "@/lib/page-metadata";

export const metadata = pageMetadata("admin");

export default function Page() {
  return <AdminPage />;
}
