"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AppFrame } from "@/components/workstation/AppFrame";
import { EntryHero } from "@/components/workstation/EntryHero";
import { LiveMarketStrip } from "@/components/workstation/LiveMarketStrip";
import { RecordedResultStrip } from "@/components/workstation/RecordedResultStrip";
import { StatusChip } from "@/components/ui/StatusChip";
import { InspectRequestSchema } from "@/lib/contracts";
import { LIVE_EXAMPLE } from "@/lib/live-example";
import type { RecordedResult } from "@/lib/recorded";

export function EntryPage({ recorded }: { readonly recorded: RecordedResult }) {
  const router = useRouter();
  const [authority, setAuthority] = useState("");
  const input = InspectRequestSchema.safeParse({ authority: authority.trim() });
  const inspect = (value: string) => router.push("/inspect?authority=" + encodeURIComponent(value));
  return (
    <AppFrame currentStage="Portfolio" environmentBadge={<StatusChip tone="neutral">Phoenix workspace</StatusChip>}>
      <EntryHero authority={authority} onAuthorityChange={setAuthority}
        authorityError={authority.trim() && !input.success ? "Enter a base58 authority of 32 to 44 characters." : undefined}
        onTryLab={() => router.push("/lab")}
        onInspect={inspect} onTryLive={() => inspect(LIVE_EXAMPLE.authority)}
        recorded={<RecordedResultStrip result={recorded} />}
        marketStrip={<LiveMarketStrip />} />
    </AppFrame>
  );
}
