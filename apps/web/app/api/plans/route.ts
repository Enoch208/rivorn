import { PlanRequestSchema } from "@/lib/contracts";
import { planResponse } from "@/lib/server/planning";
import { handle, readJson } from "@/lib/server/respond";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export const POST = (request: Request): Promise<Response> => handle(async () => planResponse(PlanRequestSchema.parse(await readJson(request))));
