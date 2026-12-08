"use client";

import { useState } from "react";
import { Copy } from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { ReceiptHash } from "./ReceiptView";

export function CopyHash({ label, value }: ReceiptHash) {
  const [feedback, setFeedback] = useState<{ readonly value: string; readonly text: string }>();
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setFeedback({ value, text: "Copied" });
    } catch {
      setFeedback({ value, text: "Clipboard unavailable. Select the hash to copy it." });
    }
  }
  return (
    <span className="copy-hash">
      <Button variant="ghost" label={"Copy " + label} onClick={copy}><Copy size={14} aria-hidden="true" />Copy</Button>
      <span className="helper" role="status">{feedback?.value === value ? feedback.text : ""}</span>
    </span>
  );
}
