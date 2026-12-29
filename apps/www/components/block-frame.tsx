"use client";

import * as React from "react";
import { DirectionProvider } from "@base-ui/react/direction-provider";
import { BlockPreview } from "@/components/block-preview";
import type { BlockSlug } from "@/lib/blocks";
import { Loading } from "@/registry/components/loading";
import { cn } from "@/registry/lib/utils";

/*
 * The two ends of the iframe a block is shown in. The site's theme needs no
 * message: the frame follows it through localStorage, see lib/playground.tsx.
 */
const READY = "block-ready";
const HELLO = "block-hello";

/** Inside the frame: the block, as large as the frame. */
export function BlockFrame({ slug }: { slug: BlockSlug }) {
  const [rtl, setRtl] = React.useState(false);

  React.useEffect(() => {
    if (window.parent === window) return;
    const say = () => window.parent.postMessage(READY, window.location.origin);
    const listen = ({ origin, source, data }: MessageEvent) => {
      if (origin !== window.location.origin || source !== window.parent) return;
      if (data === HELLO) say();
      else if (typeof data?.rtl === "boolean") setRtl(data.rtl);
    };
    window.addEventListener("message", listen);
    // Two frames later the visitor's theme is on, too.
    let frame = requestAnimationFrame(() => (frame = requestAnimationFrame(say)));
    return () => {
      window.removeEventListener("message", listen);
      cancelAnimationFrame(frame);
    };
  }, []);
  // On the document, so dialogs and menus follow.
  React.useEffect(() => {
    document.documentElement.dir = rtl ? "rtl" : "ltr";
  }, [rtl]);

  return (
    <DirectionProvider direction={rtl ? "rtl" : "ltr"}>
      <div className="h-dvh overflow-y-auto bg-surface text-on-surface">
        <BlockPreview slug={slug} framed />
      </div>
    </DirectionProvider>
  );
}

/** On the block's page: the frame itself, shown once what's in it has the right colors. */
export function BlockStage({ slug, title, rtl, className }: { slug: BlockSlug; title: string; rtl: boolean; className?: string }) {
  const frame = React.useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = React.useState(false);

  React.useEffect(() => {
    const listen = ({ source, data }: MessageEvent) => {
      if (source === frame.current?.contentWindow && data === READY) setReady(true);
    };
    window.addEventListener("message", listen);
    // It can be done before this page is.
    frame.current?.contentWindow?.postMessage(HELLO, window.location.origin);
    return () => window.removeEventListener("message", listen);
  }, []);
  React.useEffect(() => {
    if (ready) frame.current?.contentWindow?.postMessage({ rtl }, window.location.origin);
  }, [ready, rtl]);

  return (
    <div className={cn("relative overflow-hidden bg-surface", className)}>
      {!ready && <Loading variant="morph" size={56} aria-label={`Loading ${title}`} className="absolute inset-0 m-auto" />}
      <iframe
        ref={frame}
        src={`/blocks/${slug}/frame`}
        title={`${title}, live`}
        allow="autoplay; camera; clipboard-write; microphone"
        className={cn("absolute inset-0 size-full border-0 transition-opacity spring-effects-default", !ready && "opacity-0")}
      />
    </div>
  );
}
