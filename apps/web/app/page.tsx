"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AppFrame } from "@/components/workstation/AppFrame";
import { EntryHero } from "@/components/workstation/EntryHero";
import { LiveMarketStrip } from "@/components/workstation/LiveMarketStrip";
import { StatusChip } from "@/components/ui/StatusChip";
import { InspectRequestSchema } from "@/lib/contracts";

export default function Page() {
  const router = useRouter();
  const [authority, setAuthority] = useState("");
  const input = InspectRequestSchema.safeParse({ authority: authority.trim() });
  return (
    <AppFrame currentStage="Portfolio" environmentBadge={<StatusChip tone="neutral">Phoenix workspace</StatusChip>}>
      <EntryHero authority={authority} onAuthorityChange={setAuthority}
        authorityError={authority.trim() && !input.success ? "Enter a base58 authority of 32 to 44 characters." : undefined}
        onTryLab={() => router.push("/lab")}
        onInspect={() => { if (input.success) router.push("/inspect?authority=" + encodeURIComponent(input.data.authority)); }}
        marketStrip={<LiveMarketStrip />} />
    </AppFrame>
  );
}
