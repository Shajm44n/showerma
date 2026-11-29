"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { trackClient } from "@/lib/clientTrack";

/** Records which screens are opened (path only), for the FitEat Admin usage reports. */
export function UsageTracker() {
  const path = usePathname();
  useEffect(() => {
    if (path) trackClient("view", {}, path);
  }, [path]);
  return null;
}
