import { deleteDeviceKey, deviceKeyState, saveDeviceKey } from "@/db/repos/device-keys";
import { dbOrUnavailable } from "@/lib/api/db";
import { apiRoute } from "@/lib/api/route";
import { hashDeviceKey, makeDeviceKey } from "@/lib/device-key";

/** Is Mavis (the owner's desk assistant) connected, and when did it last ask? Only the owner of the project (403 otherwise), like the two below. */
export function GET(req: Request) {
  return apiRoute(req, { owner: true }, ({ userId }) => deviceKeyState(dbOrUnavailable(), userId));
}

/** Makes a key and answers it this once (only its hash is kept). A key made before stops working. */
export function POST(req: Request) {
  return apiRoute(req, { owner: true, mutates: true }, async ({ userId }) => {
    const key = makeDeviceKey();
    await saveDeviceKey(dbOrUnavailable(), userId, hashDeviceKey(key));
    return Response.json({ key }, { status: 201 });
  });
}

/** Disconnects: the key stops working at once. */
export function DELETE(req: Request) {
  return apiRoute(req, { owner: true, mutates: true }, async ({ userId }) => {
    await deleteDeviceKey(dbOrUnavailable(), userId);
    return { ok: true };
  });
}
