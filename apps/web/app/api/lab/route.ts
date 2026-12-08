import { handle } from "@/lib/server/respond";
import { recoveryLabWorkspace } from "@/lib/server/workspace";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export const POST = (): Promise<Response> => handle(recoveryLabWorkspace);
