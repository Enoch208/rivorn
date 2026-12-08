import { SimulationRequestSchema } from "@/lib/simulation-contract";
import { handle, readJson } from "@/lib/server/respond";
import { simulateLivePlan } from "@/lib/server/simulate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export const POST = (request: Request): Promise<Response> => handle(async () => simulateLivePlan(SimulationRequestSchema.parse(await readJson(request))));
