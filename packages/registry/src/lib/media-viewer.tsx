"use client";

import * as React from "react";
import { Dialog } from "@base-ui/react/dialog";
import { Button } from "@/registry/components/button";
import { type MotionProp, useMotion } from "@/registry/lib/use-motion";
import { cn } from "@/registry/lib/utils";

/*
 * Photos and videos in full screen, one at a time. A photo grows out of where
 * it was pressed and shrinks back there. Swipe or use the arrow keys for the
 * others; pull down, press Escape or press beside it to close.
 */

export interface MediaItem {
  src: string;
  /** What it shows, for people who can't see it. */
  alt: string;
  type?: "image" | "video";
  /** A smaller picture to show in the chat. */
  thumbnail?: string;
}

export interface MediaViewerLabels {
  /** Names the viewer when there's no title. */
  viewer: string;
  close: string;
  previous: string;
  next: string;
  position: (at: number, total: number) => string;
}

export const mediaViewerLabels: MediaViewerLabels = {
  viewer: "Photos and videos",
  close: "Close",
  previous: "Previous",
  next: "Next",
  position: (at, total) => `${at} of ${total}`,
};

export interface MediaViewerProps {
  items: readonly MediaItem[];
  /** The one to open. `null` while it's closed. */
  open: number | null;
  onClose: () => void;
  /** Where one of them sits on the page. The photo comes from there and goes back there. */
  origin?: (index: number) => HTMLElement | null | undefined;
  title?: React.ReactNode;
  labels?: Partial<MediaViewerLabels>;
  motion?: MotionProp;
}

export function MediaViewer({ open, onClose, ...props }: MediaViewerProps) {
  const leave = React.useRef(onClose);
  return (
    <Dialog.Root open={open !== null} onOpenChange={(next) => !next && leave.current()}>
      <Dialog.Portal>{open !== null && <Stage start={open} onClose={onClose} leaveRef={leave} {...props} />}</Dialog.Portal>
    </Dialog.Root>
  );
}

const isRtl = (element: Element) => getComputedStyle(element).direction === "rtl";
const clamp = (value: number, max: number) => Math.min(Math.max(value, 0), max);

const asIs = { transform: "translate(0px, 0px) scale(1)", clipPath: "inset(0px 0px round 0px)" };

/** What a photo in full screen has to look like to pass for its tile: as small, and cut the same way. */
function asTile(photo: DOMRect, tile: DOMRect) {
  const scale = Math.max(tile.width / photo.width, tile.height / photo.height);
  const x = tile.x + tile.width / 2 - photo.x - photo.width / 2;
  const y = tile.y + tile.height / 2 - photo.y - photo.height / 2;
  const cut = (side: "width" | "height") => Math.max(0, (photo[side] - tile[side] / scale) / 2);
  return { transform: `translate(${x}px, ${y}px) scale(${scale})`, clipPath: `inset(${cut("height")}px ${cut("width")}px round ${8 / scale}px)` };
}

/** How far down to pull before it lets go, in px. */
const PULL = 90;

interface StageProps extends Omit<MediaViewerProps, "open"> {
  start: number;
  leaveRef: React.RefObject<() => void>;
}

function Stage({ items, start, onClose, leaveRef, origin, title, labels: labelsProp, motion }: StageProps) {
  const labels = { ...mediaViewerLabels, ...labelsProp };
  const popup = React.useRef<HTMLDivElement>(null);
  const backdrop = React.useRef<HTMLDivElement>(null);
  const track = React.useRef<HTMLUListElement>(null);
  const strip = React.useRef<HTMLDivElement>(null);
  const [index, setIndex] = React.useState(start);
  const [closing, setClosing] = React.useState(false);
  const { animate, reducedMotion } = useMotion(motion);
  const many = items.length > 1;

  const photoAt = (i: number) => track.current?.children[i]?.querySelector<HTMLElement>("img, video");

  /* ------------------------------------------------------- from one to the next -- */

  /** Where the last press is taking it. Pressing twice goes two further, though the first is still under way. */
  const aim = React.useRef({ index: start, at: 0 });
  const goTo = (i: number, behavior: ScrollBehavior = reducedMotion ? "instant" : "smooth") => {
    const area = track.current!;
    aim.current = { index: i, at: performance.now() };
    area.scrollTo?.({ left: (isRtl(area) ? -1 : 1) * i * area.clientWidth, behavior });
  };
  const step = (by: number) => goTo(clamp((performance.now() - aim.current.at < 500 ? aim.current.index : index) + by, items.length - 1));

  React.useEffect(() => {
    track.current?.querySelectorAll("video").forEach((video) => video !== photoAt(index) && video.pause());
    strip.current?.children[index]?.scrollIntoView?.({ block: "nearest", inline: "center", behavior: "smooth" });
  }, [index]);

  /* ---------------------------------------------------------- opening, closing -- */

  /** Moves the photo between its tile and here. The tile is empty meanwhile: there's only one photo. */
  const fly = (photo: HTMLElement, tile: HTMLElement, from: typeof asIs, to: typeof asIs) => {
    tile.style.visibility = "hidden";
    const flight = animate(photo, { transform: [from.transform, to.transform], clipPath: [from.clipPath, to.clipPath] });
    const land = () => {
      tile.style.visibility = "";
      flight.cancel();
    };
    return { finished: flight.finished, land };
  };

  React.useLayoutEffect(() => {
    goTo(start, "instant");
    const photo = photoAt(start);
    const tile = origin?.(start);
    if (!photo || !tile) return;
    let flight: ReturnType<typeof fly> | undefined;
    let gone = false;
    const open = () => {
      photo.style.opacity = "";
      if (gone || !photo.offsetWidth) return;
      flight = fly(photo, tile, asTile(photo.getBoundingClientRect(), tile.getBoundingClientRect()), asIs);
      void flight.finished.then(flight.land);
    };
    // Its size isn't known before it has loaded.
    const loaded = photo instanceof HTMLVideoElement ? photo.readyState > 0 : (photo as HTMLImageElement).complete;
    if (loaded) open();
    else {
      photo.style.opacity = "0";
      photo.addEventListener(photo instanceof HTMLVideoElement ? "loadedmetadata" : "load", open, { once: true });
      photo.addEventListener("error", open, { once: true });
    }
    return () => {
      gone = true;
      photo.style.opacity = "";
      flight?.land();
    };
    // It opens once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const leave = () => {
    if (closing) return;
    setClosing(true);
    if (backdrop.current) backdrop.current.style.opacity = "0";
    const photo = photoAt(index);
    if (!photo?.offsetWidth) return onClose();
    if (photo instanceof HTMLVideoElement) photo.pause();
    // From wherever it was pulled to.
    const from = { ...asIs, transform: photo.style.transform || asIs.transform };
    photo.style.transform = "";
    const tile = origin?.(index);
    if (tile) {
      // It may be half scrolled away.
      tile.scrollIntoView?.({ block: "nearest", behavior: "instant" });
      const { finished, land } = fly(photo, tile, from, asTile(photo.getBoundingClientRect(), tile.getBoundingClientRect()));
      void finished.then(() => {
        land();
        onClose();
      });
    } else {
      // One of those behind the "+3". It has no place to go back to.
      void animate(photo, { opacity: [1, 0], transform: [from.transform, "translate(0px, 0px) scale(0.8)"] }, { type: "effects" }).finished.then(onClose);
    }
  };
  React.useEffect(() => {
    leaveRef.current = leave;
  });

  /* --------------------------------------------------------------- pulling down -- */

  const pull = React.useRef<{ x: number; y: number; at: number; far: boolean } | null>(null);
  const pullTo = (x: number, y: number) => {
    const photo = photoAt(index);
    if (!photo || !backdrop.current) return;
    photo.style.transform = `translate(${x}px, ${y}px) scale(${1 - Math.min(Math.abs(y) / 1200, 0.3)})`;
    backdrop.current.style.opacity = String(1 - Math.min(Math.abs(y) / 400, 0.7));
  };
  const letGo = (event: React.PointerEvent) => {
    const from = pull.current;
    pull.current = null;
    delete popup.current!.dataset.pulling;
    if (!from?.far) return;
    const y = event.clientY - from.y;
    const fast = Math.abs(y) / (performance.now() - from.at) > 0.5;
    if (event.type === "pointerup" && (Math.abs(y) > PULL || fast)) return leave();
    const photo = photoAt(index)!;
    const back = animate(photo, { transform: [photo.style.transform, asIs.transform] }, { speed: "fast" });
    photo.style.transform = "";
    void back.finished.then(back.cancel);
    backdrop.current!.style.opacity = "";
  };

  /* ------------------------------------------------------------------- drawing -- */

  // The rest of the screen fades around the photo.
  const fades = "transition-opacity spring-effects-default in-data-starting-style:opacity-0 in-data-pulling:opacity-0 in-data-closing:opacity-0";
  return (
    <>
      <Dialog.Backdrop
        ref={backdrop}
        data-slot="media-viewer-backdrop"
        data-motion={motion}
        // Photos look best on black, in a light theme too.
        className="dark fixed inset-0 z-50 bg-surface transition-opacity spring-effects-default data-starting-style:opacity-0"
      />
      <Dialog.Popup
        ref={popup}
        initialFocus={popup}
        finalFocus={() => origin?.(index) ?? origin?.(0) ?? true}
        aria-label={title ? undefined : labels.viewer}
        data-slot="media-viewer"
        data-motion={motion}
        data-closing={closing ? "" : undefined}
        onKeyDown={(event) => {
          // A video has its own use for the arrow keys.
          if (event.target instanceof HTMLVideoElement) return;
          const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
          if (!by) return;
          event.preventDefault();
          step(isRtl(event.currentTarget) ? -by : by);
        }}
        className="dark fixed inset-0 z-50 overflow-hidden text-on-surface outline-none data-closing:pointer-events-none"
      >
        <ul
          ref={track}
          data-slot="media-viewer-track"
          onScroll={({ currentTarget: { scrollLeft, clientWidth } }) => !closing && clientWidth && setIndex(clamp(Math.round(Math.abs(scrollLeft) / clientWidth), items.length - 1))}
          onPointerDown={(event) => {
            // Not while it's zoomed in: then a finger looks around.
            if (event.pointerType !== "touch" || !event.isPrimary || (window.visualViewport?.scale ?? 1) > 1.01) return;
            pull.current = { x: event.clientX, y: event.clientY, at: performance.now(), far: false };
          }}
          onPointerMove={(event) => {
            const from = pull.current;
            if (!from) return;
            const [x, y] = [event.clientX - from.x, event.clientY - from.y];
            if (!from.far && Math.abs(y) < 8) return;
            from.far = true;
            popup.current!.dataset.pulling = "";
            pullTo(x, y);
          }}
          onPointerUp={letGo}
          onPointerCancel={letGo}
          className="absolute inset-0 flex touch-pan-x touch-pinch-zoom snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {items.map((item, i) => (
            <li
              key={i}
              inert={i !== index}
              // Beside the photo is the way out.
              onClick={(event) => event.target === event.currentTarget && leave()}
              className={cn("flex h-full w-full shrink-0 snap-center snap-always items-center justify-center pt-16 not-pointer-coarse:px-20", many ? "pb-24" : "pb-16 pointer-coarse:pb-0")}
            >
              {item.type === "video" ? (
                <video src={item.src} poster={item.thumbnail} aria-label={item.alt} controls playsInline autoPlay={i === start} preload="metadata" className="max-h-full max-w-full" />
              ) : (
                <img src={item.src} alt={item.alt} draggable={false} loading={Math.abs(i - index) > 1 ? "lazy" : "eager"} className="max-h-full max-w-full object-contain select-none" />
              )}
            </li>
          ))}
        </ul>

        <header className={cn("absolute inset-x-0 top-0 flex items-center gap-2 bg-linear-to-b from-surface/80 to-transparent p-2 pb-4", fades)}>
          <Button size="icon" variant="standard" motion={motion} aria-label={labels.close} onClick={leave} className="text-on-surface">
            <Icon d="m6.5 6.5 11 11M17.5 6.5l-11 11" />
          </Button>
          <span className="flex min-w-0 flex-col">
            {title && <Dialog.Title className="truncate text-title-medium">{title}</Dialog.Title>}
            {many && (
              <span role="status" className="text-body-small text-on-surface-variant tabular-nums">
                {labels.position(index + 1, items.length)}
              </span>
            )}
          </span>
        </header>

        {many && (
          <>
            {([-1, 1] as const).map((by) => (
              <div key={by} className={cn("absolute top-1/2 -translate-y-1/2 pointer-coarse:hidden", by < 0 ? "start-4" : "end-4", fades)}>
                <Button
                  size="icon-md"
                  variant="tonal"
                  motion={motion}
                  aria-label={by < 0 ? labels.previous : labels.next}
                  disabled={index === (by < 0 ? 0 : items.length - 1)}
                  // The arrow keys go on working from here.
                  focusableWhenDisabled
                  onClick={() => step(by)}
                  className="data-disabled:opacity-0"
                >
                  <Icon d={by < 0 ? "m14.5 6-6 6 6 6" : "m9.5 6 6 6-6 6"} className="rtl:-scale-x-100" />
                </Button>
              </div>
            ))}
            <div className={cn("absolute inset-x-0 bottom-0 flex bg-linear-to-t from-surface/80 to-transparent px-4 pt-6 pb-4", fades)}>
              <div ref={strip} data-slot="media-viewer-strip" className="mx-auto flex max-w-full gap-1.5 overflow-x-auto p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {items.map((item, i) => (
                  <button
                    key={i}
                    type="button"
                    aria-label={item.alt}
                    aria-current={i === index ? "true" : undefined}
                    onClick={() => goTo(i)}
                    className="focus-ring size-12 shrink-0 cursor-pointer overflow-hidden rounded-shape-medium opacity-50 ring-primary transition-[opacity,box-shadow] spring-effects-fast hover:opacity-80 aria-current:opacity-100 aria-current:ring-2 *:size-full *:object-cover"
                  >
                    <MediaPicture item={item} />
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
      </Dialog.Popup>
    </>
  );
}

function Icon({ d, className }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d={d} />
    </svg>
  );
}

/** The picture of a photo or a video, without a name: whatever it's in has one. */
export function MediaPicture({ item: { src, type, thumbnail }, onDuration }: { item: MediaItem; onDuration?: (seconds: number) => void }) {
  if (type !== "video" || (thumbnail && !onDuration)) return <img src={thumbnail ?? src} alt="" draggable={false} />;
  // Safari shows nothing until it's told which moment to show.
  return <video src={`${src}#t=0.1`} poster={thumbnail} aria-hidden="true" muted playsInline preload="metadata" tabIndex={-1} onLoadedMetadata={({ currentTarget }) => onDuration?.(currentTarget.duration)} className="pointer-events-none" />;
}
