import { ZodError } from "zod";

export class ApiFailure extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export const ok = (body: unknown): Response =>
  new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json", "cache-control": "no-store" } });

const failure = (status: number, code: string, message: string): Response =>
  new Response(JSON.stringify({ error: { code, message } }), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

export const fail = (error: unknown): Response => {
  if (error instanceof ApiFailure) {
    return failure(error.status, error.code, error.message);
  }
  if (error instanceof ZodError) {
    const issues = error.issues.slice(0, 4).map((issue) => `${issue.path.join(".") || "body"}: ${issue.message}`);
    return failure(400, "INVALID_REQUEST", issues.join("; "));
  }
  if (error instanceof Error && error.message.startsWith("snapshot hash mismatch")) {
    return failure(422, "SNAPSHOT_HASH_MISMATCH", error.message);
  }
  if (error instanceof Error && error.message.startsWith("missing Phoenix program binary")) {
    return failure(503, "PHOENIX_PROGRAMS_UNAVAILABLE", error.message);
  }
  return failure(500, "INTERNAL_ERROR", error instanceof Error ? error.message : "unexpected failure");
};

export const readJson = async (request: Request): Promise<unknown> => {
  const text = await request.text();
  if (text.length > 2_000_000) {
    throw new ApiFailure(413, "PAYLOAD_TOO_LARGE", "request body exceeds 2 MB");
  }
  if (text.trim() === "") {
    return {};
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new ApiFailure(400, "INVALID_JSON", "request body is not valid JSON");
  }
};

export const handle = async (work: () => Promise<unknown>): Promise<Response> => {
  try {
    return ok(await work());
  } catch (error) {
    return fail(error);
  }
};
