import { ExecuteRequestSchema } from "@/lib/contracts";
import { executeResponse } from "@/lib/server/execution";
import { handle, readJson } from "@/lib/server/respond";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export const POST = (request: Request): Promise<Response> => handle(async () => executeResponse(ExecuteRequestSchema.parse(await readJson(request))));
