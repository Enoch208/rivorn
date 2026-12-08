import { selectLiveExample } from "@/lib/live-example";
import { handle } from "@/lib/server/respond";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export const GET = (): Promise<Response> => handle(() => selectLiveExample());
