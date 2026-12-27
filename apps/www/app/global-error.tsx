"use client";

import NextError from "next/error";
import posthog from "posthog-js";
import { useEffect } from "react";

// Render errors never reach window.onerror, so autocapture misses them: report them here.
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    posthog.captureException(error);
  }, [error]);

  return (
    // global-error replaces the root layout, so it brings its own html and body.
    <html lang="en">
      <body>
        {/* statusCode 0 renders Next.js's generic error message. */}
        <NextError statusCode={0} />
      </body>
    </html>
  );
}
