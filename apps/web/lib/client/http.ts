import type { z } from "zod";
import { ApiErrorSchema } from "@/lib/contracts";

export async function request<T>(url: string, schema: z.ZodType<T>, body?: unknown, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, {
    method: body === undefined ? "GET" : "POST",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
    signal,
  });
  const raw = await response.text();
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error(`HTTP ${response.status} · The endpoint returned an unreadable response.`);
  }
  if (!response.ok) {
    const parsed = ApiErrorSchema.safeParse(data);
    if (parsed.success) throw new Error(`${parsed.data.error.code} · ${parsed.data.error.message}`);
    throw new Error(`HTTP ${response.status} · The error response did not match the API contract.`);
  }
  const result = schema.safeParse(data);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new Error(`INVALID_RESPONSE · ${issue.path.join(".") || "response"} · ${issue.message}`);
  }
  return result.data;
}

export const errorMessage = (error: unknown) => error instanceof Error ? error.message : "The request failed.";
