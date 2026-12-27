"use client";

import * as React from "react";
import { track } from "@/lib/analytics";

/** Counts visits to pages that don't exist, so broken links show up. Renders nothing. */
export function TrackNotFound() {
  React.useEffect(() => track("page_not_found", {}), []);
  return null;
}
