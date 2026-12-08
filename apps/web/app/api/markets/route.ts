import { handle } from "@/lib/server/respond";
import { liveMarkets } from "@/lib/server/markets";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = (): Promise<Response> => handle(liveMarkets);
