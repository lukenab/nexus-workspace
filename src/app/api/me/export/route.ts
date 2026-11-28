import { exportAccount } from "@/db/repos/account";
import { dbOrUnavailable } from "@/lib/api/db";
import { apiRoute } from "@/lib/api/route";

/** Everything the person has in Nexus as one JSON file ("Xuất dữ liệu" in Cài đặt). Never the Gmail token or where files are kept. */
export function GET(req: Request) {
  return apiRoute(req, { bucket: "account" }, async ({ userId }) => {
    const data = await exportAccount(dbOrUnavailable(), userId);
    const day = data.exportedAt.slice(0, 10);
    return new Response(JSON.stringify(data, null, 2), {
      headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="nexus-data-${day}.json"` },
    });
  });
}
