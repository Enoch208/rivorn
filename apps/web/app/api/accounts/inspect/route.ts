import { InspectRequestSchema } from "@/lib/contracts";
import { liveWorkspace } from "@/lib/server/inspect";
import { handle, readJson } from "@/lib/server/respond";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export const POST = (request: Request): Promise<Response> =>
  handle(async () => liveWorkspace(InspectRequestSchema.parse(await readJson(request)).authority));
