"use client";

import { useEffect, useState } from "react";

export function usePlanExpiry(expiresAtMs: number) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, []);
  return Math.max(0, Math.ceil((expiresAtMs - now) / 1000));
}
