import { handle } from "@/lib/server/respond";
import { sandboxEnvironment } from "@/lib/server/environment";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = (): Promise<Response> =>
  handle(async () => {
    const environment = sandboxEnvironment();
    return {
      status: "ok",
      sandbox: "Phoenix program binaries in LiteSVM (local)",
      programs: environment.programs.manifest.programs.map(({ file, sha256 }) => ({ file, sha256 })),
      captureAt: environment.capture.capturedAt,
    };
  });
