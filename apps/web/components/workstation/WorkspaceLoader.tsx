"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Panel } from "@/components/ui/Panel";
import { API_ROUTES, InspectRequestSchema, WorkspaceResponseSchema, type WorkspaceResponse } from "@/lib/contracts";
import { errorMessage, request } from "@/lib/client/http";
import { AppFrame } from "./AppFrame";
import { Workstation } from "./Workstation";

type Props = { readonly mode: "lab" } | { readonly mode: "inspect"; readonly authority: string };

export function WorkspaceLoader(props: Props) {
  return props.mode === "inspect" && !props.authority ? <ExampleLookup /> : <LoadAccount {...props} />;
}

function ExampleLookup() {
  const params = useSearchParams();
  return params.get("example") === "1" && !params.has("authority")
    ? <LoadAccount key="example" mode="example" /> : <LoadAccount key="invalid" mode="inspect" authority="" />;
}

function LoadAccount(props: Props | { readonly mode: "example" }) {
  const { mode } = props;
  const authority = mode === "inspect" ? props.authority : undefined;
  const [workspace, setWorkspace] = useState<WorkspaceResponse>();
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const invalid = mode === "inspect" && !InspectRequestSchema.safeParse({ authority }).success;
  useEffect(() => {
    if (invalid) return;
    const controller = new AbortController();
    const signal = controller.signal;
    const body = mode === "example" ? undefined : mode === "lab" ? {} : { authority };
    const route = mode === "example" ? "/api/accounts/example" : API_ROUTES[mode];
    request(route, WorkspaceResponseSchema, body, signal).then(value => {
      if (!signal.aborted) setWorkspace(value);
    }).catch((cause: unknown) => { if (!signal.aborted) setError(errorMessage(cause)); });
    return () => controller.abort();
  }, [mode, authority, attempt, invalid]);
  if (workspace) return <Workstation workspace={workspace} />;
  const message = invalid ? "INVALID_AUTHORITY · Enter a base58 authority of 32 to 44 characters." : error;
  return <AppFrame currentStage="Portfolio" live={mode !== "lab"}><Panel title={mode === "lab" ? "Recovery lab" : "Phoenix account"}>
    <div className="flow">
      {message ? <p role="alert" className="error">{message}</p> :
        <p role="status">{mode === "lab" ? "Building Phoenix exchange in LiteSVM (local)" : mode === "example"
          ? "Checking live example accounts for open positions…" : "Reading the Phoenix account and market snapshot…"}</p>}
      <div className="actions">{error && <Button onClick={() => { setError(""); setAttempt(value => value + 1); }}>Retry</Button>}
        <Link className="button button-secondary" href="/">Return to entry</Link></div>
    </div>
  </Panel></AppFrame>;
}
