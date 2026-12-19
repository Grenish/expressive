"use client";

import * as React from "react";
import {
  AlertDialog,
  AlertDialogActions,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogIcon,
  AlertDialogTitle,
} from "@/registry/components/alert-dialog";
import { Button } from "@/registry/components/button";
import { ConnectedButton, ConnectedButtonGroup } from "@/registry/components/button-group";
import { Carousel, CarouselItem } from "@/registry/components/carousel";
import { Checkbox } from "@/registry/components/checkbox";
import { FilterChip } from "@/registry/components/chip";
import {
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/registry/components/dialog";
import { Divider } from "@/registry/components/divider";
import { Fab } from "@/registry/components/fab";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@/registry/components/menu";
import { NavigationBar, NavigationBarItem } from "@/registry/components/navigation-bar";
import { NavigationRail, NavigationRailItem } from "@/registry/components/navigation-rail";
import { LinearProgress } from "@/registry/components/progress";
import { Shape } from "@/registry/components/shape";
import { Slider } from "@/registry/components/slider";
import { TextField } from "@/registry/components/text-field";
import { Toolbar, ToolbarButton, ToolbarSeparator } from "@/registry/components/toolbar";
import { useReducedMotion } from "@/registry/lib/use-reduced-motion";
import { cn } from "@/registry/lib/utils";

/*
 * Photo gallery block: an adaptive Material 3 Expressive photo library with a
 * keyline Memories carousel, asymmetric editorial bento and tight contact-sheet
 * grids, Shift+click range multi-selection with spatial inset morph and floating
 * contextual toolbar, a cinematic fullscreen lightbox viewer with ambient glow,
 * slideshow playback, pan/zoom/rotate, filmstrip scrubbing, keyboard shortcuts
 * and editable EXIF/tags details, album organization, favorites, archive/undo,
 * and local photo uploads.
 *
 * Built-in sample photos load curated photography from Unsplash and gracefully
 * fall back to seed-reactive vector scenes if offline or when `src` is omitted.
 * Pass `initialPhotos` with your own URLs (or pick local images via "Add
 * photos") and wire `onToggleFavorite`, `onAlbumsChange`, `onAssignAlbum`,
 * `onUpdatePhoto`, `onUpload`, `onArchive`, `onDelete`, or `onDownload` to
 * persist changes to your backend.
 */

export type GallerySection = "library" | "favorites" | "albums" | "archive";
export type GalleryDensity = "comfortable" | "compact";
export type GallerySort = "newest" | "oldest" | "title" | "favorites";
export type GalleryAspect = "landscape" | "portrait" | "wide" | "square";

export type ArtworkScene =
  | "coastal-dusk"
  | "alpine-ridge"
  | "brutalist-arch"
  | "desert-dunes"
  | "botanical-glass"
  | "aurora-fjord"
  | "lighthouse-cove"
  | "spiral-concrete"
  | "terraced-valley"
  | "moonlit-bay"
  | "sunlit-atrium"
  | "misty-pines";

export interface GalleryPhoto {
  id: string;
  title: string;
  alt: string;
  /** Real image URL. When omitted (or if offline), falls back to the seed-reactive `scene`. */
  src?: string;
  /** Built-in seed-reactive art scene used as fallback when `src` is absent or unavailable. */
  scene?: ArtworkScene;
  aspect: GalleryAspect;
  /** ISO date captured (`YYYY-MM-DD`). */
  capturedAt: string;
  /** Grouping label shown above date clusters in Library view. */
  collection?: string;
  location: string;
  camera: string;
  exposure: string;
  dimensions: string;
  fileSize: string;
  tags: string[];
  albumIds: string[];
  favorite?: boolean;
  archived?: boolean;
  caption?: string;
}

export interface GalleryAlbum {
  id: string;
  title: string;
  description?: string;
}

export interface PhotoGalleryBlockProps {
  brandName?: string;
  brandMark?: React.ReactNode;
  initialPhotos?: GalleryPhoto[];
  initialAlbums?: GalleryAlbum[];
  defaultSection?: GallerySection;
  defaultDensity?: GalleryDensity;
  defaultSort?: GallerySort;
  /** Persist newly uploaded image files. Throw an Error to display an inline upload alert. */
  onUpload?: (files: File[], albumId: string | null) => void | Promise<void>;
  onToggleFavorite?: (ids: string[], favorite: boolean) => void;
  onAlbumsChange?: (albums: GalleryAlbum[]) => void;
  onAssignAlbum?: (photoIds: string[], albumId: string, action: "add" | "remove") => void;
  onUpdatePhoto?: (id: string, patch: Partial<Pick<GalleryPhoto, "caption" | "tags">>) => void;
  onArchive?: (ids: string[], archived: boolean) => void;
  onDelete?: (ids: string[]) => void | Promise<void>;
  onDownload?: (photos: GalleryPhoto[]) => void;
  className?: string;
}

// ---------------------------------------------------------------------------
// Icons (24px stroked SVGs; swap for your icon set)

function Svg({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {children}
    </svg>
  );
}

const iconPaths = {
  menu: <path d="M4 6h16M4 12h16M4 18h16" />,
  menuOpen: <path d="M4 6h11M4 12h8M4 18h11M20 9l-3 3 3 3" />,
  photos: (
    <>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
      <circle cx="9" cy="9.5" r="1.5" />
      <path d="m20.5 15.5-4.5-4.5-6.5 6.5" />
    </>
  ),
  heart: <path d="M12 20.5s-7.5-4.8-7.5-10.4A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.8c0 5.6-7.5 10.4-7.5 10.4Z" />,
  heartFilled: (
    <path
      d="M12 20.5s-7.5-4.8-7.5-10.4A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.8c0 5.6-7.5 10.4-7.5 10.4Z"
      fill="currentColor"
    />
  ),
  albums: (
    <>
      <rect x="4" y="6.5" width="16" height="13.5" rx="2.5" />
      <path d="M7.5 4h9" />
      <circle cx="9.5" cy="11" r="1.3" />
      <path d="m20 16-4-4-5.5 5.5" />
    </>
  ),
  archive: <path d="M4 5.5h16v3.5H4V5.5ZM5.5 9h13v10a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 19V9ZM10 13h4" />,
  restore: <path d="M4 12a8 8 0 1 0 2.3-5.6L4 8.7M4 4v4.7h4.7" />,
  upload: <path d="M12 16V5m0 0-4 4m4-4 4 4M4 17v1.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V17" />,
  download: <path d="M12 4v11m0 0 4-4m-4 4-4-4M4 17v1.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V17" />,
  plus: <path d="M12 5v14M5 12h14" />,
  folderPlus: <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7ZM12 11v5M9.5 13.5h5" />,
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m20 20-4.2-4.2" />
    </>
  ),
  comfortable: (
    <>
      <rect x="3.5" y="4" width="8.5" height="16" rx="1.5" />
      <rect x="14" y="4" width="6.5" height="7" rx="1.5" />
      <rect x="14" y="13" width="6.5" height="7" rx="1.5" />
    </>
  ),
  compact: (
    <>
      <rect x="3.5" y="3.5" width="4.5" height="4.5" rx="1" />
      <rect x="9.75" y="3.5" width="4.5" height="4.5" rx="1" />
      <rect x="16" y="3.5" width="4.5" height="4.5" rx="1" />
      <rect x="3.5" y="9.75" width="4.5" height="4.5" rx="1" />
      <rect x="9.75" y="9.75" width="4.5" height="4.5" rx="1" />
      <rect x="16" y="9.75" width="4.5" height="4.5" rx="1" />
      <rect x="3.5" y="16" width="4.5" height="4.5" rx="1" />
      <rect x="9.75" y="16" width="4.5" height="4.5" rx="1" />
      <rect x="16" y="16" width="4.5" height="4.5" rx="1" />
    </>
  ),
  chevronLeft: <path d="m14.5 6.5-5.5 5.5 5.5 5.5" />,
  chevronRight: <path d="m9.5 6.5 5.5 5.5-5.5 5.5" />,
  back: <path d="M19 12H5m0 0 6 6m-6-6 6-6" />,
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 16v-4.5M12 8.2h.01" />
    </>
  ),
  zoomIn: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m20 20-4.2-4.2M11 8.5v5M8.5 11h5" />
    </>
  ),
  zoomOut: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m20 20-4.2-4.2M8.5 11h5" />
    </>
  ),
  play: <path d="M7.5 5.5 18.5 12l-11 6.5V5.5Z" fill="currentColor" stroke="none" />,
  pause: (
    <>
      <rect x="6.5" y="5" width="4" height="14" rx="1.2" fill="currentColor" stroke="none" />
      <rect x="13.5" y="5" width="4" height="14" rx="1.2" fill="currentColor" stroke="none" />
    </>
  ),
  rotateCw: <path d="M20 12a8 8 0 1 1-2.3-5.6L20 8.7M20 4v4.7h-4.7" />,
  sort: <path d="M4 7h12M4 12h9M4 17h6M18 8v9m0 0-2.5-2.5M18 17l2.5-2.5" />,
  sparkles: (
    <path d="M12 3.5 13.8 8.8 19 10.5 13.8 12.2 12 17.5 10.2 12.2 5 10.5 10.2 8.8 12 3.5ZM18.5 15l.7 2.1 2.1.7-2.1.7-.7 2.1-.7-2.1-2.1-.7 2.1-.7.7-2.1Z" />
  ),
  trash: <path d="M4 7h16M9 7V4.8A.8.8 0 0 1 9.8 4h4.4a.8.8 0 0 1 .8.8V7M6.5 7l1 12.2a1.5 1.5 0 0 0 1.5 1.3h6a1.5 1.5 0 0 0 1.5-1.3l1-12.2M10 11.5v5M14 11.5v5" />,
  close: <path d="M18 6 6 18M6 6l12 12" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  more: (
    <>
      <circle cx="12" cy="5.5" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="12" cy="18.5" r="1.2" fill="currentColor" stroke="none" />
    </>
  ),
  rename: <path d="M4 20h4l10.5-10.5a2 2 0 0 0-4-4L4 16v4ZM13.5 6.5l4 4" />,
  camera: (
    <>
      <path d="M4 8.5A2 2 0 0 1 6 6.5h2l1.4-2h5.2l1.4 2h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-9Z" />
      <circle cx="12" cy="13" r="3.2" />
    </>
  ),
  pin: (
    <>
      <path d="M12 21s6.5-5.4 6.5-10.8a6.5 6.5 0 1 0-13 0C5.5 15.6 12 21 12 21Z" />
      <circle cx="12" cy="10.2" r="2.2" />
    </>
  ),
  tag: (
    <>
      <path d="M4.5 12.2V5.8A1.3 1.3 0 0 1 5.8 4.5h6.4l7.3 7.3a1.8 1.8 0 0 1 0 2.5l-5.2 5.2a1.8 1.8 0 0 1-2.5 0l-7.3-7.3Z" />
      <circle cx="8.8" cy="8.8" r="1.1" fill="currentColor" stroke="none" />
    </>
  ),
  selectBox: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="3" />
      <path d="m8.5 12 2.3 2.3 4.7-4.8" />
    </>
  ),
} satisfies Record<string, React.ReactNode>;

type IconName = keyof typeof iconPaths;

function Icon({ name, className }: { name: IconName; className?: string }) {
  return <Svg className={className}>{iconPaths[name]}</Svg>;
}

// ---------------------------------------------------------------------------
// Photo media renderer (Unsplash / user `src` with seed-reactive SVG fallback)

function unsplashPhoto(id: string, width = 1400) {
  return `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${width}&q=80`;
}

function PhotoArtwork({
  photo,
  eager = false,
  decorative = false,
  className,
}: {
  photo: GalleryPhoto;
  eager?: boolean;
  decorative?: boolean;
  className?: string;
}) {
  const uid = React.useId().replace(/:/g, "");
  const [failed, setFailed] = React.useState(false);

  React.useEffect(() => {
    setFailed(false);
  }, [photo.src]);

  if (photo.src && !failed) {
    return (
      <img
        src={photo.src}
        alt={decorative ? "" : photo.alt}
        aria-hidden={decorative ? true : undefined}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        draggable={false}
        onError={() => setFailed(true)}
        className={cn("size-full bg-surface-container-high object-cover select-none", className)}
      />
    );
  }

  const scene = photo.scene ?? "coastal-dusk";
  return (
    <svg
      viewBox="0 0 400 300"
      preserveAspectRatio="xMidYMid slice"
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : photo.alt}
      aria-hidden={decorative ? true : undefined}
      className={cn("size-full select-none", className)}
    >
      <defs>
        <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0%" stopColor="var(--ex-color-primary-fixed)" />
          <stop offset="55%" stopColor="var(--ex-color-tertiary-fixed)" />
          <stop offset="100%" stopColor="var(--ex-color-secondary-fixed)" />
        </linearGradient>
        <linearGradient id={`${uid}-dusk`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--ex-color-tertiary-fixed)" />
          <stop offset="52%" stopColor="var(--ex-color-primary-fixed)" />
          <stop offset="100%" stopColor="var(--ex-color-secondary-fixed-dim)" />
        </linearGradient>
        <linearGradient id={`${uid}-night`} x1="0" y1="0" x2="0.2" y2="1">
          <stop offset="0%" stopColor="var(--ex-color-on-primary-fixed)" />
          <stop offset="55%" stopColor="var(--ex-color-on-primary-fixed-variant)" />
          <stop offset="100%" stopColor="var(--ex-color-on-secondary-fixed)" />
        </linearGradient>
        <linearGradient id={`${uid}-warm`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--ex-color-secondary-fixed)" />
          <stop offset="50%" stopColor="var(--ex-color-tertiary-fixed)" />
          <stop offset="100%" stopColor="var(--ex-color-primary-fixed-dim)" />
        </linearGradient>
        <radialGradient id={`${uid}-glow`} cx="68%" cy="34%" r="48%">
          <stop offset="0%" stopColor="var(--ex-color-tertiary-fixed)" stopOpacity="0.92" />
          <stop offset="48%" stopColor="var(--ex-color-primary-fixed)" stopOpacity="0.42" />
          <stop offset="100%" stopColor="var(--ex-color-on-primary-fixed-variant)" stopOpacity="0" />
        </radialGradient>
      </defs>

      {scene === "coastal-dusk" && (
        <>
          <rect width="400" height="300" fill={`url(#${uid}-dusk)`} />
          <rect width="400" height="300" fill={`url(#${uid}-glow)`} />
          <circle cx="272" cy="108" r="36" fill="var(--ex-color-tertiary-fixed)" opacity="0.95" />
          <path d="M0 184 Q88 150 176 172 T340 164 L400 178 L400 300 L0 300 Z" fill="var(--ex-color-on-primary-fixed-variant)" opacity="0.52" />
          <rect x="0" y="196" width="400" height="104" fill="var(--ex-color-on-primary-fixed)" opacity="0.46" />
          <path d="M236 212 H308 M248 228 H298 M258 244 H288 M264 260 H282" stroke="var(--ex-color-tertiary-fixed)" strokeWidth="5" strokeLinecap="round" opacity="0.82" />
          <path d="M0 226 Q72 204 148 232 L112 300 L0 300 Z" fill="var(--ex-color-on-primary-fixed)" opacity="0.62" />
        </>
      )}

      {scene === "alpine-ridge" && (
        <>
          <rect width="400" height="300" fill={`url(#${uid}-sky)`} />
          <circle cx="112" cy="78" r="24" fill="var(--ex-color-tertiary-fixed)" opacity="0.92" />
          <path d="M-10 230 L96 112 L182 194 L274 86 L410 224 L410 300 L-10 300 Z" fill="var(--ex-color-on-secondary-fixed-variant)" opacity="0.58" />
          <path d="M274 86 L316 142 L286 150 L264 132 L242 152 Z" fill="var(--ex-color-primary-fixed)" opacity="0.92" />
          <path d="M-10 264 L118 158 L224 236 L326 164 L410 248 L410 300 L-10 300 Z" fill="var(--ex-color-on-primary-fixed-variant)" opacity="0.78" />
          <path d="M0 262 Q140 236 270 268 T400 260 L400 300 L0 300 Z" fill="var(--ex-color-on-primary-fixed)" opacity="0.65" />
        </>
      )}

      {scene === "brutalist-arch" && (
        <>
          <rect width="400" height="300" fill={`url(#${uid}-warm)`} />
          <polygon points="0,0 185,0 110,300 0,300" fill="var(--ex-color-on-primary-fixed-variant)" opacity="0.22" />
          <rect x="64" y="42" width="272" height="258" rx="18" fill="var(--ex-color-secondary-fixed)" opacity="0.9" />
          <path d="M116 300 V158 A84 84 0 0 1 284 158 V300 Z" fill="var(--ex-color-on-primary-fixed-variant)" opacity="0.75" />
          <path d="M150 300 V168 A50 50 0 0 1 250 168 V300 Z" fill="var(--ex-color-tertiary-fixed-dim)" />
          <polygon points="150,300 250,180 250,300" fill="var(--ex-color-on-primary-fixed)" opacity="0.28" />
          <line x1="64" y1="88" x2="336" y2="88" stroke="var(--ex-color-on-secondary-fixed)" strokeWidth="1.5" opacity="0.22" />
        </>
      )}

      {scene === "desert-dunes" && (
        <>
          <rect width="400" height="300" fill={`url(#${uid}-warm)`} />
          <circle cx="308" cy="84" r="34" fill="var(--ex-color-tertiary-fixed)" opacity="0.95" />
          <path d="M0 176 Q116 118 228 168 T400 156 L400 300 L0 300 Z" fill="var(--ex-color-on-tertiary-fixed-variant)" opacity="0.54" />
          <path d="M0 218 Q138 154 274 222 T400 202 L400 300 L0 300 Z" fill="var(--ex-color-on-primary-fixed-variant)" opacity="0.7" />
          <path d="M134 176 Q204 206 254 300 L0 300 L0 218 Z" fill="var(--ex-color-on-primary-fixed)" opacity="0.34" />
        </>
      )}

      {scene === "botanical-glass" && (
        <>
          <rect width="400" height="300" fill={`url(#${uid}-sky)`} />
          <g stroke="var(--ex-color-on-secondary-fixed)" strokeWidth="1.5" opacity="0.18">
            <line x1="100" y1="0" x2="100" y2="300" />
            <line x1="200" y1="0" x2="200" y2="300" />
            <line x1="300" y1="0" x2="300" y2="300" />
            <line x1="0" y1="100" x2="400" y2="100" />
            <line x1="0" y1="200" x2="400" y2="200" />
          </g>
          <path d="M196 300 C192 220 144 172 88 134 C150 132 198 166 206 226 Z" fill="var(--ex-color-on-primary-fixed-variant)" opacity="0.78" />
          <path d="M204 300 C210 206 258 144 328 104 C298 176 254 226 212 260 Z" fill="var(--ex-color-on-tertiary-fixed-variant)" opacity="0.82" />
          <path d="M200 300 C196 196 208 118 226 52 C242 122 232 196 204 300 Z" fill="var(--ex-color-on-secondary-fixed-variant)" opacity="0.72" />
          <circle cx="312" cy="68" r="42" fill="var(--ex-color-tertiary-fixed)" opacity="0.62" />
        </>
      )}

      {scene === "aurora-fjord" && (
        <>
          <rect width="400" height="300" fill={`url(#${uid}-night)`} />
          <path d="M-20 116 C64 40 162 150 256 70 C316 18 370 64 420 44 L420 132 C340 160 254 110 170 168 C94 218 24 148 -20 172 Z" fill="var(--ex-color-tertiary-fixed-dim)" opacity="0.72" />
          <path d="M0 194 L112 132 L198 188 L302 122 L400 184 L400 300 L0 300 Z" fill="var(--ex-color-primary-fixed-dim)" opacity="0.28" />
          <path d="M0 214 L152 214 L204 300 L0 300 Z" fill="var(--ex-color-on-primary-fixed)" opacity="0.78" />
          <path d="M248 214 L400 214 L400 300 L196 300 Z" fill="var(--ex-color-on-secondary-fixed)" opacity="0.72" />
          <circle cx="82" cy="48" r="2.2" fill="var(--ex-color-primary-fixed)" />
          <circle cx="152" cy="34" r="1.8" fill="var(--ex-color-primary-fixed)" />
          <circle cx="332" cy="42" r="2.4" fill="var(--ex-color-tertiary-fixed)" />
          <circle cx="268" cy="56" r="1.6" fill="var(--ex-color-primary-fixed)" />
        </>
      )}

      {scene === "lighthouse-cove" && (
        <>
          <rect width="400" height="300" fill={`url(#${uid}-sky)`} />
          <polygon points="274,108 400,56 400,152" fill="var(--ex-color-tertiary-fixed)" opacity="0.58" />
          <path d="M0 206 Q128 188 260 202 T400 198 L400 300 L0 300 Z" fill="var(--ex-color-on-primary-fixed-variant)" opacity="0.62" />
          <path d="M180 226 Q254 176 346 218 L400 264 L400 300 L144 300 Z" fill="var(--ex-color-on-secondary-fixed-variant)" opacity="0.78" />
          <rect x="262" y="102" width="22" height="92" rx="4" fill="var(--ex-color-primary-fixed)" />
          <rect x="262" y="132" width="22" height="18" fill="var(--ex-color-on-tertiary-fixed-variant)" />
          <circle cx="273" cy="108" r="8" fill="var(--ex-color-on-primary-fixed)" />
        </>
      )}

      {scene === "spiral-concrete" && (
        <>
          <rect width="400" height="300" fill={`url(#${uid}-dusk)`} />
          <circle cx="200" cy="150" r="142" fill="var(--ex-color-secondary-fixed-dim)" opacity="0.82" />
          <circle cx="212" cy="154" r="106" fill="var(--ex-color-primary-fixed)" />
          <circle cx="220" cy="156" r="72" fill="var(--ex-color-on-primary-fixed-variant)" opacity="0.68" />
          <circle cx="226" cy="158" r="38" fill="var(--ex-color-tertiary-fixed)" />
          <circle cx="230" cy="158" r="16" fill="var(--ex-color-on-primary-fixed)" opacity="0.72" />
          <line x1="200" y1="8" x2="200" y2="150" stroke="var(--ex-color-primary-fixed)" strokeWidth="2.5" opacity="0.75" />
        </>
      )}

      {scene === "terraced-valley" && (
        <>
          <rect width="400" height="300" fill={`url(#${uid}-warm)`} />
          <circle cx="96" cy="72" r="28" fill="var(--ex-color-tertiary-fixed)" opacity="0.92" />
          <path d="M0 144 Q120 124 236 150 T400 138 L400 300 L0 300 Z" fill="var(--ex-color-secondary-fixed-dim)" />
          <path d="M0 176 Q140 156 268 184 T400 172 L400 300 L0 300 Z" fill="var(--ex-color-on-primary-fixed-variant)" opacity="0.46" />
          <path d="M0 212 Q112 192 226 220 T400 208 L400 300 L0 300 Z" fill="var(--ex-color-on-tertiary-fixed-variant)" opacity="0.58" />
          <path d="M0 248 Q160 226 300 256 T400 246 L400 300 L0 300 Z" fill="var(--ex-color-on-primary-fixed)" opacity="0.72" />
        </>
      )}

      {scene === "moonlit-bay" && (
        <>
          <rect width="400" height="300" fill={`url(#${uid}-night)`} />
          <circle cx="136" cy="86" r="28" fill="var(--ex-color-tertiary-fixed)" opacity="0.95" />
          <circle cx="148" cy="78" r="24" fill="var(--ex-color-on-primary-fixed)" opacity="0.88" />
          <path d="M0 186 Q130 166 250 188 T400 178 L400 300 L0 300 Z" fill="var(--ex-color-primary-fixed-dim)" opacity="0.22" />
          <path d="M110 218 H164 M120 234 H156 M128 250 H148" stroke="var(--ex-color-tertiary-fixed)" strokeWidth="4" strokeLinecap="round" opacity="0.65" />
          <path d="M244 196 Q312 138 400 172 L400 300 L216 300 Z" fill="var(--ex-color-on-primary-fixed)" opacity="0.72" />
        </>
      )}

      {scene === "sunlit-atrium" && (
        <>
          <rect width="400" height="300" fill="var(--ex-color-secondary-fixed)" />
          <polygon points="0,0 240,0 130,300 0,300" fill="var(--ex-color-tertiary-fixed)" opacity="0.92" />
          <polygon points="240,0 400,0 400,300 130,300" fill="var(--ex-color-primary-fixed)" opacity="0.82" />
          <rect x="74" y="54" width="64" height="192" rx="32" fill="var(--ex-color-tertiary-fixed-dim)" opacity="0.92" />
          <rect x="168" y="54" width="64" height="192" rx="32" fill="var(--ex-color-on-primary-fixed-variant)" opacity="0.52" />
          <rect x="262" y="54" width="64" height="192" rx="32" fill="var(--ex-color-on-secondary-fixed-variant)" opacity="0.58" />
        </>
      )}

      {scene === "misty-pines" && (
        <>
          <rect width="400" height="300" fill={`url(#${uid}-sky)`} />
          <rect x="0" y="138" width="400" height="60" fill="var(--ex-color-primary-fixed)" opacity="0.45" />
          <path d="M0 210 Q100 156 204 196 T400 178 L400 300 L0 300 Z" fill="var(--ex-color-on-secondary-fixed-variant)" opacity="0.52" />
          <g fill="var(--ex-color-on-primary-fixed)" opacity="0.72">
            <polygon points="56,164 34,254 78,254" />
            <polygon points="106,144 78,260 134,260" />
            <polygon points="160,174 138,258 182,258" />
            <polygon points="282,152 254,262 310,262" />
            <polygon points="342,168 318,260 366,260" />
          </g>
          <rect x="0" y="246" width="400" height="54" fill="var(--ex-color-on-primary-fixed-variant)" opacity="0.68" />
        </>
      )}
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Curated Unsplash sample albums & photos

const defaultAlbums: GalleryAlbum[] = [
  { id: "alb-coast", title: "Coastal Japan", description: "Golden hour shorelines, tide lines, and lighthouse studies." },
  { id: "alb-arch", title: "Architectural Studies", description: "Sculpted archways, sunlit colonnades, and spiral geometry." },
  { id: "alb-nordic", title: "Nordic Light", description: "High-latitude ridges, misty valleys, and winter night skies." },
];

const defaultPhotos: GalleryPhoto[] = [
  {
    id: "ph-1",
    title: "Naoshima Horizon",
    alt: "Warm coastal sunset horizon glowing beneath soft clouds over calm water",
    src: unsplashPhoto("1655522860376-74a33db22de0"),
    scene: "coastal-dusk",
    aspect: "wide",
    capturedAt: "2026-12-11",
    collection: "December 2026 · Coastal Japan",
    location: "Naoshima, Japan",
    camera: "Fujifilm X-T5 · 23mm f/2",
    exposure: "ƒ/2.8 · 1/500s · ISO 160",
    dimensions: "4800 × 3000 · 14.4 MP",
    fileSize: "6.4 MB",
    tags: ["Coastal", "Landscapes"],
    albumIds: ["alb-coast"],
    favorite: true,
    caption: "Last ferry light settling across the Seto Inland Sea.",
  },
  {
    id: "ph-2",
    title: "Pavilion Archway",
    alt: "Minimalist terracotta architectural archway and geometric staircase bathed in warm light",
    src: unsplashPhoto("1759351892062-c7931861c470"),
    scene: "brutalist-arch",
    aspect: "portrait",
    capturedAt: "2026-12-10",
    collection: "December 2026 · Coastal Japan",
    location: "Teshima, Japan",
    camera: "Leica Q3 · 28mm Summilux",
    exposure: "ƒ/4.0 · 1/1000s · ISO 100",
    dimensions: "3600 × 4800 · 17.3 MP",
    fileSize: "7.8 MB",
    tags: ["Architecture"],
    albumIds: ["alb-arch", "alb-coast"],
    favorite: true,
    caption: "Quiet geometric archways framing the late afternoon glare.",
  },
  {
    id: "ph-3",
    title: "Sunlit Colonnade",
    alt: "Sculpted light stone architectural arches and columns bathed in soft morning light",
    src: unsplashPhoto("1609338876036-07de98df69c3"),
    scene: "sunlit-atrium",
    aspect: "landscape",
    capturedAt: "2026-12-08",
    collection: "December 2026 · Coastal Japan",
    location: "Kyoto, Japan",
    camera: "Leica Q3 · 28mm Summilux",
    exposure: "ƒ/2.8 · 1/320s · ISO 200",
    dimensions: "4032 × 3024 · 12.2 MP",
    fileSize: "5.1 MB",
    tags: ["Architecture"],
    albumIds: ["alb-arch"],
    caption: "Warm morning bounce light along the east gallery corridor.",
  },
  {
    id: "ph-4",
    title: "Lighthouse Point",
    alt: "Illuminated white coastal lighthouse on a rocky jetty under twilight clouds",
    src: unsplashPhoto("1735607614663-180067f4f301"),
    scene: "lighthouse-cove",
    aspect: "wide",
    capturedAt: "2026-12-06",
    collection: "December 2026 · Coastal Japan",
    location: "Izu Peninsula, Japan",
    camera: "Fujifilm X-T5 · 50mm f/2",
    exposure: "ƒ/3.2 · 1/250s · ISO 320",
    dimensions: "3400 × 3400 · 11.6 MP",
    fileSize: "4.9 MB",
    tags: ["Coastal", "Architecture"],
    albumIds: ["alb-coast"],
    caption: "First beacon turn just after blue hour settled in.",
  },
  {
    id: "ph-5",
    title: "Tromsø Aurora Ribbon",
    alt: "Luminous green aurora borealis sweeping over dark snow-dusted fjord peaks and still water",
    src: unsplashPhoto("1488415032361-b7e238421f1b"),
    scene: "aurora-fjord",
    aspect: "wide",
    capturedAt: "2026-11-24",
    collection: "November 2026 · Nordic Light",
    location: "Tromsø, Norway",
    camera: "Sony A7C II · 20mm f/1.8",
    exposure: "ƒ/1.8 · 4.0s · ISO 1600",
    dimensions: "5120 × 3200 · 16.4 MP",
    fileSize: "9.2 MB",
    tags: ["Night", "Landscapes"],
    albumIds: ["alb-nordic"],
    favorite: true,
    caption: "Solar storm ribbons drifting north over Kvaløya.",
  },
  {
    id: "ph-6",
    title: "Loen Alpine Ridge",
    alt: "Snow-dusted jagged alpine mountain peaks glowing with rose alpenglow at sunrise",
    src: unsplashPhoto("1767536474726-55fd012dd09b"),
    scene: "alpine-ridge",
    aspect: "landscape",
    capturedAt: "2026-11-21",
    collection: "November 2026 · Nordic Light",
    location: "Stryn, Norway",
    camera: "Sony A7C II · 35mm f/1.8",
    exposure: "ƒ/5.6 · 1/800s · ISO 100",
    dimensions: "4400 × 3300 · 14.5 MP",
    fileSize: "6.7 MB",
    tags: ["Landscapes"],
    albumIds: ["alb-nordic"],
    caption: "Crisp morning air after the season's first snowfall.",
  },
  {
    id: "ph-7",
    title: "Misty Pine Basin",
    alt: "Dense evergreen pine forest emerging from soft low valley morning fog",
    src: unsplashPhoto("1418065460487-3e41a6c84dc5"),
    scene: "misty-pines",
    aspect: "portrait",
    capturedAt: "2026-11-18",
    collection: "November 2026 · Nordic Light",
    location: "Abisko, Sweden",
    camera: "Fujifilm X-T5 · 50mm f/2",
    exposure: "ƒ/4.0 · 1/400s · ISO 250",
    dimensions: "3200 × 4266 · 13.7 MP",
    fileSize: "5.8 MB",
    tags: ["Landscapes", "Botanical"],
    albumIds: ["alb-nordic"],
    caption: "Low valley mist holding still between timberline ridges.",
  },
  {
    id: "ph-8",
    title: "Crescent Bay",
    alt: "Starry Milky Way night sky above a quiet rocky bay with calm reflective tide",
    src: unsplashPhoto("1697438858951-b57b577db305"),
    scene: "moonlit-bay",
    aspect: "wide",
    capturedAt: "2026-11-14",
    collection: "November 2026 · Nordic Light",
    location: "Lofoten, Norway",
    camera: "Sony A7C II · 35mm f/1.8",
    exposure: "ƒ/2.0 · 2.5s · ISO 800",
    dimensions: "3600 × 3600 · 13.0 MP",
    fileSize: "5.5 MB",
    tags: ["Night", "Coastal"],
    albumIds: ["alb-nordic", "alb-coast"],
    favorite: true,
    caption: "Clear midnight tide along the eastern headland.",
  },
  {
    id: "ph-9",
    title: "Atacama Dune Curve",
    alt: "Sweeping sunlit desert sand dunes glowing amber beneath a low sunset orb",
    src: unsplashPhoto("1486314030120-d5ab85fe58cd"),
    scene: "desert-dunes",
    aspect: "landscape",
    capturedAt: "2026-10-27",
    collection: "October 2026 · Field Studies",
    location: "San Pedro, Chile",
    camera: "Leica Q3 · 28mm Summilux",
    exposure: "ƒ/8.0 · 1/1600s · ISO 100",
    dimensions: "4600 × 3450 · 15.9 MP",
    fileSize: "7.1 MB",
    tags: ["Landscapes"],
    albumIds: [],
    caption: "Wind-carved dune crests before sunset.",
  },
  {
    id: "ph-10",
    title: "Glasshouse Canopy",
    alt: "Lush deep-green tropical monstera foliage inside a quiet botanical conservatory",
    src: unsplashPhoto("1493673272479-a20888bcee10"),
    scene: "botanical-glass",
    aspect: "square",
    capturedAt: "2026-10-23",
    collection: "October 2026 · Field Studies",
    location: "Copenhagen, Denmark",
    camera: "Fujifilm X-T5 · 23mm f/2",
    exposure: "ƒ/2.8 · 1/640s · ISO 160",
    dimensions: "3500 × 3500 · 12.3 MP",
    fileSize: "5.4 MB",
    tags: ["Botanical", "Architecture"],
    albumIds: ["alb-arch"],
    caption: "Layered tropical foliage catching diffused skylight in the palm house.",
  },
  {
    id: "ph-11",
    title: "Rotunda Spiral",
    alt: "Minimalist monochrome concrete spiral staircase receding upward into a sunlit skylight",
    src: unsplashPhoto("1422284763110-6d0edd657b13"),
    scene: "spiral-concrete",
    aspect: "portrait",
    capturedAt: "2026-10-19",
    collection: "October 2026 · Field Studies",
    location: "Basel, Switzerland",
    camera: "Leica Q3 · 28mm Summilux",
    exposure: "ƒ/5.6 · 1/125s · ISO 400",
    dimensions: "3300 × 4400 · 14.5 MP",
    fileSize: "6.2 MB",
    tags: ["Architecture"],
    albumIds: ["alb-arch"],
    favorite: true,
    caption: "Looking straight up the museum rotunda stairwell.",
  },
  {
    id: "ph-12",
    title: "Terraced Morning",
    alt: "Layered terraced green vineyard hillsides fading into sunlit morning valley mist",
    src: unsplashPhoto("1764438839387-281e571e8ced"),
    scene: "terraced-valley",
    aspect: "landscape",
    capturedAt: "2026-10-12",
    collection: "October 2026 · Field Studies",
    location: "Douro Valley, Portugal",
    camera: "Fujifilm X-T5 · 50mm f/2",
    exposure: "ƒ/5.6 · 1/500s · ISO 160",
    dimensions: "4200 × 3150 · 13.2 MP",
    fileSize: "6.0 MB",
    tags: ["Landscapes", "Botanical"],
    albumIds: [],
    archived: true,
    caption: "Archived test shot from the upper vineyard overlook.",
  },
];

const DEFAULT_TAGS = ["All", "Landscapes", "Architecture", "Coastal", "Night", "Botanical"] as const;

const SORT_LABELS: Record<GallerySort, string> = {
  newest: "Newest first",
  oldest: "Oldest first",
  title: "Title A–Z",
  favorites: "Favorites first",
};

const navSections: Array<{ id: GallerySection; label: string; icon: IconName }> = [
  { id: "library", label: "Library", icon: "photos" },
  { id: "favorites", label: "Favorites", icon: "heart" },
  { id: "albums", label: "Albums", icon: "albums" },
  { id: "archive", label: "Archive", icon: "archive" },
];

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

function formatDate(iso: string) {
  const parsed = Date.parse(`${iso}T00:00:00Z`);
  return Number.isNaN(parsed) ? iso : dateFormatter.format(parsed);
}

function formatFileSize(bytes: number) {
  if (bytes < 1_000_000) return `${Math.max(1, Math.round(bytes / 1_000))} KB`;
  return `${(bytes / 1_000_000).toFixed(1)} MB`;
}

function parseMegabytes(size: string): number {
  const match = size.match(/([\d.]+)\s*(MB|KB|GB)/i);
  if (!match) return 0;
  const val = Number.parseFloat(match[1]!);
  const unit = match[2]!.toUpperCase();
  if (unit === "GB") return val * 1024;
  if (unit === "KB") return val / 1024;
  return val;
}

function parseExposureParts(exposure: string): Array<{ label: string; value: string }> {
  const parts = exposure.split("·").map((s) => s.trim()).filter(Boolean);
  if (parts.length === 3) {
    return [
      { label: "Aperture", value: parts[0]! },
      { label: "Shutter", value: parts[1]! },
      { label: "ISO", value: parts[2]!.replace(/^ISO\s*/i, "") },
    ];
  }
  return [{ label: "Exposure", value: exposure }];
}

function BrandMark() {
  return (
    <span className="relative grid size-8 shrink-0 place-items-center text-primary">
      <Shape name="flower" className="size-8" />
      <span className="absolute size-2 rounded-shape-full bg-on-primary" />
    </span>
  );
}

interface StatusBanner {
  message: string;
  undo?: () => void;
}

interface MemoryHighlight {
  id: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  cover: GalleryPhoto;
  photoIds: string[];
  onOpen: () => void;
}

/** Asymmetric editorial bento span classes for 3- and 4-photo chronological spreads. */
function bentoSpanClass(groupSize: number, index: number, mirrored: boolean): string {
  if (groupSize === 4) {
    if (!mirrored) {
      if (index === 0) return "col-span-2 row-span-2 @2xl/main:col-span-6 @2xl/main:row-span-2";
      if (index === 1) return "col-span-1 row-span-1 @2xl/main:col-span-3 @2xl/main:row-span-1";
      if (index === 2) return "col-span-1 row-span-1 @2xl/main:col-span-3 @2xl/main:row-span-1";
      return "col-span-2 row-span-1 @2xl/main:col-span-6 @2xl/main:row-span-1";
    }
    if (index === 0) return "col-span-2 row-span-1 @2xl/main:col-span-6 @2xl/main:row-span-1";
    if (index === 1) return "col-span-2 row-span-2 @2xl/main:col-span-6 @2xl/main:row-span-2";
    if (index === 2) return "col-span-1 row-span-1 @2xl/main:col-span-3 @2xl/main:row-span-1";
    return "col-span-1 row-span-1 @2xl/main:col-span-3 @2xl/main:row-span-1";
  }
  if (groupSize === 3) {
    if (index === 0) return "col-span-2 row-span-2 @2xl/main:col-span-7 @2xl/main:row-span-2";
    return "col-span-1 row-span-1 @2xl/main:col-span-5 @2xl/main:row-span-1";
  }
  return "";
}

// ---------------------------------------------------------------------------
// Main block

export function PhotoGalleryBlock({
  brandName = "Gallery",
  brandMark,
  initialPhotos,
  initialAlbums,
  defaultSection = "library",
  defaultDensity = "comfortable",
  defaultSort = "newest",
  onUpload,
  onToggleFavorite,
  onAlbumsChange,
  onAssignAlbum,
  onUpdatePhoto,
  onArchive,
  onDelete,
  onDownload,
  className,
}: PhotoGalleryBlockProps) {
  const rootRef = React.useRef<HTMLDivElement>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const objectUrlsRef = React.useRef<string[]>([]);
  const lastSelectedIdRef = React.useRef<string | null>(null);
  const nextId = React.useRef(1);
  const reducedMotion = useReducedMotion();

  const [width, setWidth] = React.useState<number | null>(null);
  const [railChoice, setRailChoice] = React.useState<boolean | null>(null);

  const [photos, setPhotos] = React.useState<GalleryPhoto[]>(() => initialPhotos ?? defaultPhotos);
  const [albums, setAlbums] = React.useState<GalleryAlbum[]>(() => initialAlbums ?? defaultAlbums);
  const [section, setSection] = React.useState<GallerySection>(defaultSection);
  const [activeAlbumId, setActiveAlbumId] = React.useState<string | null>(null);
  const [density, setDensity] = React.useState<GalleryDensity>(defaultDensity);
  const [sort, setSort] = React.useState<GallerySort>(defaultSort);
  const [query, setQuery] = React.useState("");
  const [activeTag, setActiveTag] = React.useState<string>("All");
  const [selectMode, setSelectMode] = React.useState(false);
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(() => new Set());

  // Fullscreen lightbox viewer state
  const [viewerPhotoId, setViewerPhotoId] = React.useState<string | null>(null);
  const [viewerPlaylistIds, setViewerPlaylistIds] = React.useState<string[] | null>(null);
  const [zoom, setZoom] = React.useState(100);
  const [rotation, setRotation] = React.useState(0);
  const [pan, setPan] = React.useState({ x: 0, y: 0 });
  const [panning, setPanning] = React.useState(false);
  const panOriginRef = React.useRef<{ x: number; y: number; startX: number; startY: number } | null>(null);
  const [slideshowPlaying, setSlideshowPlaying] = React.useState(false);
  const [infoOpen, setInfoOpen] = React.useState(false);
  const [editingCaption, setEditingCaption] = React.useState(false);
  const [captionDraft, setCaptionDraft] = React.useState("");
  const [tagDraft, setTagDraft] = React.useState("");

  // Dialogs & feedback
  const [banner, setBanner] = React.useState<StatusBanner | null>(null);
  const [uploadError, setUploadError] = React.useState<string | null>(null);
  const [draggingOver, setDraggingOver] = React.useState(false);
  const dragDepth = React.useRef(0);

  const [newAlbumOpen, setNewAlbumOpen] = React.useState(false);
  const [newAlbumTitle, setNewAlbumTitle] = React.useState("");
  const [newAlbumDesc, setNewAlbumDesc] = React.useState("");
  const [newAlbumError, setNewAlbumError] = React.useState<string | null>(null);

  const [renameAlbumId, setRenameAlbumId] = React.useState<string | null>(null);
  const [renameAlbumValue, setRenameAlbumValue] = React.useState("");
  const [renameAlbumError, setRenameAlbumError] = React.useState<string | null>(null);

  const [albumPickerIds, setAlbumPickerIds] = React.useState<string[] | null>(null);
  const [inlineAlbumTitle, setInlineAlbumTitle] = React.useState("");
  const [deleteIds, setDeleteIds] = React.useState<string[] | null>(null);

  // Measure container width so NavigationRail expands naturally on wide shells.
  React.useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const measure = () => setWidth(el.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Revoke any object URLs created for local uploads on unmount.
  React.useEffect(() => {
    return () => {
      for (const url of objectUrlsRef.current) URL.revokeObjectURL(url);
    };
  }, []);

  const wide = (width ?? 1280) >= 1100;
  const railExpanded = railChoice ?? wide;
  React.useEffect(() => setRailChoice(null), [wide]);

  const activeAlbum = React.useMemo(
    () => (activeAlbumId ? albums.find((album) => album.id === activeAlbumId) ?? null : null),
    [albums, activeAlbumId],
  );

  const activePhotos = React.useMemo(() => photos.filter((photo) => !photo.archived), [photos]);
  const favoritesCount = React.useMemo(() => activePhotos.filter((photo) => photo.favorite).length, [activePhotos]);
  const archiveCount = React.useMemo(() => photos.filter((photo) => photo.archived).length, [photos]);

  const totalStorageMb = React.useMemo(
    () => photos.reduce((sum, photo) => sum + parseMegabytes(photo.fileSize), 0),
    [photos],
  );
  const storagePercent = Math.min(100, Math.max(4, Math.round((totalStorageMb / 2048) * 100)));

  // Dynamic tag filter strip (includes any tags added by the user)
  const tagFilters = React.useMemo(() => {
    const seen = new Set<string>(DEFAULT_TAGS);
    for (const photo of photos) {
      for (const tag of photo.tags) seen.add(tag);
    }
    return Array.from(seen);
  }, [photos]);

  // Visible photos for the active section / album / search / tag / sort
  const visiblePhotos = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = photos.filter((photo) => {
      if (section === "archive") {
        if (!photo.archived) return false;
      } else {
        if (photo.archived) return false;
        if (section === "favorites" && !photo.favorite) return false;
        if (section === "albums" && activeAlbumId && !photo.albumIds.includes(activeAlbumId)) return false;
      }
      if (activeTag !== "All" && !photo.tags.includes(activeTag)) return false;
      if (q) {
        const hay = `${photo.title} ${photo.location} ${photo.camera} ${photo.tags.join(" ")} ${photo.caption ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return filtered.sort((a, b) => {
      if (sort === "oldest") return a.capturedAt.localeCompare(b.capturedAt);
      if (sort === "title") return a.title.localeCompare(b.title);
      if (sort === "favorites") {
        const favDiff = Number(Boolean(b.favorite)) - Number(Boolean(a.favorite));
        if (favDiff !== 0) return favDiff;
      }
      return b.capturedAt.localeCompare(a.capturedAt);
    });
  }, [photos, section, activeAlbumId, activeTag, query, sort]);

  // Group library photos by collection/month heading
  const groupedPhotos = React.useMemo(() => {
    const groups: Array<{ label: string; photos: GalleryPhoto[] }> = [];
    for (const photo of visiblePhotos) {
      const label = photo.collection ?? formatDate(photo.capturedAt);
      const last = groups.at(-1);
      if (last && last.label === label) last.photos.push(photo);
      else groups.push({ label, photos: [photo] });
    }
    return groups;
  }, [visiblePhotos]);

  // Curated Memories & Highlights for the Material 3 Expressive Carousel
  const memories = React.useMemo<MemoryHighlight[]>(() => {
    const items: MemoryHighlight[] = [];
    for (const album of albums) {
      const albumPhotos = activePhotos.filter((photo) => photo.albumIds.includes(album.id));
      if (albumPhotos.length === 0) continue;
      items.push({
        id: `mem-${album.id}`,
        eyebrow: "Album",
        title: album.title,
        subtitle: `${albumPhotos.length} ${albumPhotos.length === 1 ? "photo" : "photos"}`,
        cover: albumPhotos[0]!,
        photoIds: albumPhotos.map((p) => p.id),
        onOpen: () => {
          setSection("albums");
          setActiveAlbumId(album.id);
          setSelectedIds(new Set());
          setSelectMode(false);
        },
      });
    }
    const favoritePhotos = activePhotos.filter((photo) => photo.favorite);
    if (favoritePhotos.length > 0) {
      items.push({
        id: "mem-favorites",
        eyebrow: "Highlights",
        title: "Best of 2026",
        subtitle: `${favoritePhotos.length} ${favoritePhotos.length === 1 ? "favorite" : "favorites"}`,
        cover: favoritePhotos[favoritePhotos.length - 1] ?? favoritePhotos[0]!,
        photoIds: favoritePhotos.map((p) => p.id),
        onOpen: () => {
          setSection("favorites");
          setActiveAlbumId(null);
          setSelectedIds(new Set());
          setSelectMode(false);
        },
      });
    }
    const fieldStudies = activePhotos.filter((photo) => photo.collection?.includes("Field Studies"));
    if (fieldStudies.length > 0) {
      items.push({
        id: "mem-field-studies",
        eyebrow: "October 2026",
        title: "Field Studies",
        subtitle: `${fieldStudies.length} ${fieldStudies.length === 1 ? "photo" : "photos"}`,
        cover: fieldStudies[0]!,
        photoIds: fieldStudies.map((p) => p.id),
        onOpen: () => openViewer(fieldStudies[0]!.id, fieldStudies.map((p) => p.id), false),
      });
    }
    return items;
  }, [albums, activePhotos]);

  const selectedPhotos = React.useMemo(
    () => photos.filter((photo) => selectedIds.has(photo.id)),
    [photos, selectedIds],
  );
  const allSelectedFavorited = selectedPhotos.length > 0 && selectedPhotos.every((photo) => photo.favorite);
  const allVisibleSelected = visiblePhotos.length > 0 && visiblePhotos.every((photo) => selectedIds.has(photo.id));

  // Viewer playlist: either a custom highlight/memory playlist or current visiblePhotos
  const viewerPhotos = React.useMemo(() => {
    if (!viewerPlaylistIds) return visiblePhotos;
    const byId = new Map(photos.map((photo) => [photo.id, photo]));
    const resolved = viewerPlaylistIds.map((id) => byId.get(id)).filter((p): p is GalleryPhoto => Boolean(p));
    return resolved.length > 0 ? resolved : visiblePhotos;
  }, [viewerPlaylistIds, photos, visiblePhotos]);

  const viewerIndex = React.useMemo(
    () => (viewerPhotoId ? viewerPhotos.findIndex((photo) => photo.id === viewerPhotoId) : -1),
    [viewerPhotos, viewerPhotoId],
  );
  const viewerPhoto = viewerIndex >= 0 ? viewerPhotos[viewerIndex]! : null;

  const resetTransform = React.useCallback(() => {
    setZoom(100);
    setRotation(0);
    setPan({ x: 0, y: 0 });
  }, []);

  const openViewer = (photoId: string, playlistIds: string[] | null = null, autoplay = false) => {
    setViewerPlaylistIds(playlistIds);
    setViewerPhotoId(photoId);
    resetTransform();
    setSlideshowPlaying(autoplay && !reducedMotion);
    setEditingCaption(false);
  };

  const closeViewer = () => {
    setViewerPhotoId(null);
    setViewerPlaylistIds(null);
    setSlideshowPlaying(false);
    setEditingCaption(false);
    resetTransform();
  };

  const stepViewer = React.useCallback(
    (delta: -1 | 1, fromSlideshow = false) => {
      if (viewerIndex < 0 || viewerPhotos.length <= 1) return;
      const next = viewerPhotos[(viewerIndex + delta + viewerPhotos.length) % viewerPhotos.length];
      if (next) {
        setViewerPhotoId(next.id);
        resetTransform();
        setEditingCaption(false);
        if (!fromSlideshow) setSlideshowPlaying(false);
      }
    },
    [viewerIndex, viewerPhotos, resetTransform],
  );

  // Reset pan when zooming back down to 100%
  React.useEffect(() => {
    if (zoom <= 100) setPan({ x: 0, y: 0 });
  }, [zoom]);

  // Auto-advance timer when Slideshow is playing
  React.useEffect(() => {
    if (!slideshowPlaying || !viewerPhoto || viewerPhotos.length <= 1 || zoom > 100 || editingCaption || albumPickerIds || deleteIds) {
      return;
    }
    const timer = window.setInterval(() => stepViewer(1, true), 3500);
    return () => window.clearInterval(timer);
  }, [slideshowPlaying, viewerPhoto, viewerPhotos.length, zoom, editingCaption, albumPickerIds, deleteIds, stepViewer]);

  // Fullscreen viewer keyboard shortcuts (ArrowLeft/Right, Space, +/-, 0, R, F, I)
  React.useEffect(() => {
    if (!viewerPhoto || albumPickerIds || deleteIds) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA"].includes(target.tagName)) return;
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        stepViewer(-1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        stepViewer(1);
      } else if (event.key === " ") {
        event.preventDefault();
        setSlideshowPlaying((playing) => !playing);
      } else if (event.key === "+" || event.key === "=") {
        event.preventDefault();
        setSlideshowPlaying(false);
        setZoom((z) => Math.min(250, z + 25));
      } else if (event.key === "-") {
        event.preventDefault();
        setZoom((z) => Math.max(100, z - 25));
      } else if (event.key === "0") {
        event.preventDefault();
        resetTransform();
      } else if (event.key.toLowerCase() === "r") {
        event.preventDefault();
        setRotation((deg) => (deg + 90) % 360);
      } else if (event.key.toLowerCase() === "i") {
        event.preventDefault();
        setInfoOpen((open) => !open);
      } else if (event.key.toLowerCase() === "f") {
        event.preventDefault();
        toggleFavorite([viewerPhoto.id]);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [viewerPhoto, albumPickerIds, deleteIds, stepViewer, resetTransform]);

  // Escape exits selection when no overlay is open
  React.useEffect(() => {
    if (selectedIds.size === 0 || viewerPhotoId || newAlbumOpen || renameAlbumId || albumPickerIds || deleteIds) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSelectedIds(new Set());
        setSelectMode(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedIds.size, viewerPhotoId, newAlbumOpen, renameAlbumId, albumPickerIds, deleteIds]);

  // Section & selection handlers
  const switchSection = (nextSection: GallerySection) => {
    setSection(nextSection);
    if (nextSection !== "albums") setActiveAlbumId(null);
    setSelectedIds(new Set());
    setSelectMode(false);
    setUploadError(null);
  };

  const toggleSelect = (id: string, checked?: boolean, shiftKey = false) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      const shouldSelect = checked ?? !next.has(id);
      if (shiftKey && lastSelectedIdRef.current) {
        const startIdx = visiblePhotos.findIndex((p) => p.id === lastSelectedIdRef.current);
        const endIdx = visiblePhotos.findIndex((p) => p.id === id);
        if (startIdx >= 0 && endIdx >= 0) {
          const [lo, hi] = startIdx < endIdx ? [startIdx, endIdx] : [endIdx, startIdx];
          for (let i = lo; i <= hi; i++) {
            const targetId = visiblePhotos[i]!.id;
            if (shouldSelect) next.add(targetId);
            else next.delete(targetId);
          }
          lastSelectedIdRef.current = id;
          return next;
        }
      }
      if (shouldSelect) next.add(id);
      else next.delete(id);
      lastSelectedIdRef.current = id;
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(visiblePhotos.map((photo) => photo.id)));
    }
  };

  const clearSelection = () => {
    setSelectedIds(new Set());
    setSelectMode(false);
    lastSelectedIdRef.current = null;
  };

  // Photo mutations
  const toggleFavorite = (ids: string[], force?: boolean) => {
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    const allFav = photos.filter((photo) => idSet.has(photo.id)).every((photo) => photo.favorite);
    const nextFav = force ?? !allFav;
    setPhotos((prev) => prev.map((photo) => (idSet.has(photo.id) ? { ...photo, favorite: nextFav } : photo)));
    onToggleFavorite?.(ids, nextFav);
    setBanner({
      message:
        ids.length === 1
          ? nextFav
            ? "Added to Favorites"
            : "Removed from Favorites"
          : nextFav
            ? `Favorited ${ids.length} photos`
            : `Removed ${ids.length} photos from Favorites`,
    });
  };

  const updatePhotoMeta = (id: string, patch: Partial<Pick<GalleryPhoto, "caption" | "tags">>) => {
    setPhotos((prev) => prev.map((photo) => (photo.id === id ? { ...photo, ...patch } : photo)));
    onUpdatePhoto?.(id, patch);
  };

  const setArchiveState = (ids: string[], archived: boolean) => {
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    setPhotos((prev) => prev.map((photo) => (idSet.has(photo.id) ? { ...photo, archived } : photo)));
    onArchive?.(ids, archived);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const id of ids) next.delete(id);
      return next;
    });
    if (viewerPhotoId && idSet.has(viewerPhotoId)) closeViewer();
    setBanner({
      message: archived
        ? ids.length === 1
          ? "Archived 1 photo"
          : `Archived ${ids.length} photos`
        : ids.length === 1
          ? "Restored 1 photo to Library"
          : `Restored ${ids.length} photos to Library`,
      undo: archived ? () => setArchiveState(ids, false) : undefined,
    });
  };

  const confirmDeletePermanently = async () => {
    if (!deleteIds || deleteIds.length === 0) return;
    const ids = deleteIds;
    const idSet = new Set(ids);
    await onDelete?.(ids);
    setPhotos((prev) => prev.filter((photo) => !idSet.has(photo.id)));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const id of ids) next.delete(id);
      return next;
    });
    if (viewerPhotoId && idSet.has(viewerPhotoId)) closeViewer();
    setDeleteIds(null);
    setBanner({
      message: ids.length === 1 ? "Deleted 1 photo permanently" : `Deleted ${ids.length} photos permanently`,
    });
  };

  const downloadPhotos = (targets: GalleryPhoto[]) => {
    if (targets.length === 0) return;
    onDownload?.(targets);
    setBanner({
      message:
        targets.length === 1
          ? `Prepared "${targets[0]!.title}" for download`
          : `Prepared ${targets.length} photos for download`,
    });
  };

  // Upload real local image files
  const handleUploadFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;
    setUploadError(null);

    const validImages = files.filter(
      (file) => file.type.startsWith("image/") || /\.(png|jpe?g|webp|gif|avif|svg)$/i.test(file.name),
    );
    if (validImages.length === 0) {
      setUploadError("Only image files (PNG, JPG, WebP, AVIF, SVG) can be added to the gallery.");
      return;
    }

    const targetAlbumId = section === "albums" ? activeAlbumId : null;
    try {
      await onUpload?.(validImages, targetAlbumId);
      const added: GalleryPhoto[] = validImages.map((file) => {
        const url = typeof URL !== "undefined" && typeof URL.createObjectURL === "function" ? URL.createObjectURL(file) : undefined;
        if (url) objectUrlsRef.current.push(url);
        const title = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ") || "Uploaded photo";
        const today = new Date().toISOString().slice(0, 10);
        return {
          id: `ph-upload-${nextId.current++}`,
          title,
          alt: title,
          src: url,
          scene: "coastal-dusk",
          aspect: "landscape",
          capturedAt: today,
          collection: "Recent Uploads",
          location: "Local Upload",
          camera: "Uploaded image",
          exposure: "Original resolution",
          dimensions: "Auto",
          fileSize: formatFileSize(file.size),
          tags: ["Landscapes"],
          albumIds: targetAlbumId ? [targetAlbumId] : [],
          caption: `Added from ${file.name}`,
        };
      });

      setPhotos((prev) => [...added, ...prev]);
      if (section === "archive") setSection("library");
      setBanner({
        message:
          added.length === 1
            ? `Added "${added[0]!.title}" to ${activeAlbum ? activeAlbum.title : "Library"}`
            : `Added ${added.length} photos to ${activeAlbum ? activeAlbum.title : "Library"}`,
      });
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : "Could not upload selected photos. Please try again.");
    }
  };

  // Album mutations
  const createAlbum = (rawTitle: string, rawDescription?: string): GalleryAlbum | null => {
    const title = rawTitle.trim();
    if (!title) {
      setNewAlbumError("Enter an album name.");
      return null;
    }
    if (albums.some((album) => album.title.toLowerCase() === title.toLowerCase())) {
      setNewAlbumError(`An album named "${title}" already exists.`);
      return null;
    }
    const created: GalleryAlbum = {
      id: `alb-${nextId.current++}`,
      title,
      description: rawDescription?.trim() || undefined,
    };
    const nextAlbums = [...albums, created];
    setAlbums(nextAlbums);
    onAlbumsChange?.(nextAlbums);
    setNewAlbumError(null);
    return created;
  };

  const handleCreateAlbumSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const created = createAlbum(newAlbumTitle, newAlbumDesc);
    if (!created) return;
    setNewAlbumOpen(false);
    setNewAlbumTitle("");
    setNewAlbumDesc("");
    setBanner({ message: `Created album "${created.title}"` });
  };

  const handleRenameAlbumSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!renameAlbumId) return;
    const title = renameAlbumValue.trim();
    if (!title) {
      setRenameAlbumError("Enter an album name.");
      return;
    }
    if (albums.some((album) => album.id !== renameAlbumId && album.title.toLowerCase() === title.toLowerCase())) {
      setRenameAlbumError(`An album named "${title}" already exists.`);
      return;
    }
    const nextAlbums = albums.map((album) => (album.id === renameAlbumId ? { ...album, title } : album));
    setAlbums(nextAlbums);
    onAlbumsChange?.(nextAlbums);
    setRenameAlbumId(null);
    setRenameAlbumError(null);
    setBanner({ message: `Renamed album to "${title}"` });
  };

  const deleteAlbum = (albumId: string) => {
    const target = albums.find((album) => album.id === albumId);
    const nextAlbums = albums.filter((album) => album.id !== albumId);
    setAlbums(nextAlbums);
    setPhotos((prev) =>
      prev.map((photo) =>
        photo.albumIds.includes(albumId) ? { ...photo, albumIds: photo.albumIds.filter((id) => id !== albumId) } : photo,
      ),
    );
    onAlbumsChange?.(nextAlbums);
    if (activeAlbumId === albumId) setActiveAlbumId(null);
    if (target) setBanner({ message: `Deleted album "${target.title}"` });
  };

  const assignToAlbum = (photoIds: string[], albumId: string, action: "add" | "remove") => {
    const idSet = new Set(photoIds);
    setPhotos((prev) =>
      prev.map((photo) => {
        if (!idSet.has(photo.id)) return photo;
        const has = photo.albumIds.includes(albumId);
        if (action === "add" && !has) return { ...photo, albumIds: [...photo.albumIds, albumId] };
        if (action === "remove" && has) return { ...photo, albumIds: photo.albumIds.filter((id) => id !== albumId) };
        return photo;
      }),
    );
    onAssignAlbum?.(photoIds, albumId, action);
    const albumTitle = albums.find((album) => album.id === albumId)?.title ?? "album";
    setBanner({
      message:
        action === "add"
          ? `Added ${photoIds.length} ${photoIds.length === 1 ? "photo" : "photos"} to "${albumTitle}"`
          : `Removed ${photoIds.length} ${photoIds.length === 1 ? "photo" : "photos"} from "${albumTitle}"`,
    });
  };

  const openNewAlbumDialog = () => {
    setNewAlbumTitle("");
    setNewAlbumDesc("");
    setNewAlbumError(null);
    setNewAlbumOpen(true);
  };

  const inAlbumsOverview = section === "albums" && activeAlbum === null;
  const heading =
    section === "albums" && activeAlbum
      ? activeAlbum.title
      : navSections.find((entry) => entry.id === section)?.label ?? "Library";
  const hasFilters = query.trim().length > 0 || activeTag !== "All";
  const isChronologicalLibrary = section === "library" && !hasFilters && (sort === "newest" || sort === "oldest");
  const showMemories = isChronologicalLibrary && memories.length > 0;
  const mark = brandMark ?? <BrandMark />;

  // Photo card renderer (pure gallery-first photography at rest; crisp hover/focus overlays)
  function renderPhotoTile(photo: GalleryPhoto, spanClass = "") {
    const selected = selectedIds.has(photo.id);
    const selectionActive = selectMode || selectedIds.size > 0;
    const compact = density === "compact";

    return (
      <li
        key={photo.id}
        data-selected={selected ? "" : undefined}
        className={cn(
          "group relative overflow-hidden transition-[background-color,box-shadow] spring-effects-fast",
          compact ? "aspect-square rounded-shape-small" : "rounded-shape-large",
          !compact && !spanClass && "h-44 @lg/main:h-52 @2xl/main:h-56",
          spanClass,
          selected ? "bg-primary/18 p-2 shadow-[inset_0_0_0_2px_var(--ex-color-primary)]" : "bg-surface-container-low",
        )}
      >
        <div
          className={cn(
            "relative size-full overflow-hidden transition-transform spring-spatial-fast",
            selected
              ? "scale-[0.97] rounded-shape-medium"
              : compact
                ? "rounded-shape-small"
                : "rounded-shape-large",
          )}
        >
          <PhotoArtwork
            photo={photo}
            className="transition-transform spring-spatial-default group-hover:scale-[1.03]"
          />

          {/* Primary click/keyboard trigger covering the tile */}
          <button
            type="button"
            aria-label={selectMode ? `Toggle selection for ${photo.title}` : `View ${photo.title}`}
            onClick={(event) => {
              if (selectionActive || event.shiftKey) toggleSelect(photo.id, undefined, event.shiftKey);
              else openViewer(photo.id);
            }}
            className={cn(
              "focus-ring absolute inset-0 cursor-pointer outline-none focus-visible:outline-offset-[-3px]",
              compact ? "rounded-shape-small" : "rounded-shape-large",
            )}
          />

          {/* Top overlay controls — hidden at rest so photography breathes */}
          <div className="pointer-events-none absolute inset-x-2 top-2 z-10 flex items-center justify-between gap-1">
            <span
              className={cn(
                "pointer-events-auto inline-flex size-8 items-center justify-center rounded-shape-full bg-surface/90 shadow-elevation-1 backdrop-blur-xs transition-opacity spring-effects-fast",
                selected || selectionActive ? "opacity-100" : "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100",
              )}
              onClick={(event) => {
                if (event.shiftKey) {
                  event.preventDefault();
                  toggleSelect(photo.id, undefined, true);
                }
              }}
            >
              <Checkbox
                aria-label={`Select ${photo.title}`}
                checked={selected}
                onCheckedChange={(checked) => toggleSelect(photo.id, checked)}
                className="size-8"
              />
            </span>

            <Button
              size="icon-xs"
              variant="standard"
              aria-label={photo.favorite ? `Remove ${photo.title} from favorites` : `Favorite ${photo.title}`}
              aria-pressed={Boolean(photo.favorite)}
              onClick={() => toggleFavorite([photo.id])}
              className={cn(
                "pointer-events-auto bg-scrim/45 backdrop-blur-xs transition-opacity spring-effects-fast hover:bg-scrim/65",
                photo.favorite
                  ? "text-tertiary-fixed opacity-95"
                  : "text-surface-container-lowest opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 dark:text-on-surface",
              )}
            >
              <Icon name={photo.favorite ? "heartFilled" : "heart"} className="size-4" />
            </Button>
          </div>

          {/* Pure neutral photographic scrim caption — reveals smoothly on hover/focus */}
          {!compact && (
            <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-linear-to-t from-scrim/80 via-scrim/35 to-transparent px-3.5 pt-12 pb-3 text-surface-container-lowest opacity-0 translate-y-1 transition-[opacity,transform,translate,scale,rotate] spring-effects-fast group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:translate-y-0 group-focus-within:opacity-100 dark:text-on-surface">
              <div className="flex min-w-0 flex-col">
                <span className="truncate text-label-large font-semibold">{photo.title}</span>
                <span className="truncate text-label-small opacity-85">{photo.location}</span>
              </div>
              {spanClass.includes("row-span-2") && photo.tags[0] && (
                <span className="hidden shrink-0 rounded-shape-full bg-scrim/45 px-2.5 py-0.5 text-label-small backdrop-blur-xs @md/main:inline-block">
                  {photo.tags[0]}
                </span>
              )}
            </div>
          )}
        </div>
      </li>
    );
  }

  return (
    <div
      ref={rootRef}
      data-slot="photo-gallery"
      className={cn(
        "@container/shell flex h-dvh w-full overflow-hidden bg-surface-container text-on-surface",
        width === null && "[&_[data-slot=navigation-rail]]:transition-none",
        className,
      )}
    >
      {/* Hidden image uploader */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        tabIndex={-1}
        aria-hidden="true"
        className="hidden"
        onChange={(event) => {
          if (event.target.files) void handleUploadFiles(event.target.files);
          event.target.value = "";
        }}
      />

      {/* Medium & wide containers: adaptive Material 3 NavigationRail + quick albums & storage */}
      <div className="hidden h-full shrink-0 flex-col overflow-y-auto @2xl/shell:flex">
        <NavigationRail
          aria-label="Gallery sidebar navigation"
          expanded={railExpanded}
          className="h-auto shrink-0 pb-3"
          header={
            <>
              <Button
                size="icon"
                variant="standard"
                aria-label={railExpanded ? "Collapse navigation" : "Expand navigation"}
                aria-expanded={railExpanded}
                onClick={() => setRailChoice(!railExpanded)}
              >
                <Icon name={railExpanded ? "menuOpen" : "menu"} />
              </Button>
              <Fab
                color="tertiary-container"
                icon={<Icon name="upload" />}
                aria-label="Add photos"
                onClick={() => fileInputRef.current?.click()}
                className="w-max px-4"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "grid transition-[grid-template-columns] spring-spatial-default",
                    railExpanded ? "grid-cols-[1fr]" : "grid-cols-[0fr]",
                  )}
                >
                  <span
                    className={cn(
                      "overflow-hidden text-title-medium whitespace-nowrap transition-[padding] spring-spatial-default",
                      railExpanded ? "ps-3" : "ps-0",
                    )}
                  >
                    Add photos
                  </span>
                </span>
              </Fab>
            </>
          }
        >
          {navSections.map((entry) => (
            <NavigationRailItem
              key={entry.id}
              render={<button type="button" />}
              icon={<Icon name={entry.icon} />}
              label={entry.label}
              badge={
                entry.id === "favorites" && favoritesCount > 0
                  ? favoritesCount
                  : entry.id === "archive" && archiveCount > 0
                    ? archiveCount
                    : undefined
              }
              active={section === entry.id && !(entry.id === "albums" && activeAlbumId)}
              onClick={() => switchSection(entry.id)}
            />
          ))}
        </NavigationRail>

        {/* Quick albums shortcut list & storage footer when expanded */}
        {railExpanded && (
          <div className="flex w-60 flex-1 flex-col gap-4 px-5 pt-2 pb-5">
            <Divider />

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between px-1">
                <span className="text-label-medium font-semibold text-on-surface-variant">Albums</span>
                <Button size="icon-xs" variant="standard" aria-label="Create album" onClick={openNewAlbumDialog}>
                  <Icon name="plus" className="size-4" />
                </Button>
              </div>
              <ul className="flex flex-col gap-0.5">
                {albums.map((album) => {
                  const albumPhotos = activePhotos.filter((p) => p.albumIds.includes(album.id));
                  const cover = albumPhotos[0];
                  const isCurrent = section === "albums" && activeAlbumId === album.id;
                  return (
                    <li key={album.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setSection("albums");
                          setActiveAlbumId(album.id);
                          setSelectedIds(new Set());
                          setSelectMode(false);
                        }}
                        className={cn(
                          "state-layer focus-ring flex w-full cursor-pointer items-center gap-2.5 rounded-shape-medium px-2 py-1.5 text-start transition-colors spring-effects-fast",
                          isCurrent
                            ? "bg-secondary-container text-on-secondary-container"
                            : "text-on-surface-variant hover:text-on-surface",
                        )}
                      >
                        <span className="size-7 shrink-0 overflow-hidden rounded-shape-small bg-surface-container-highest">
                          {cover ? (
                            <PhotoArtwork photo={cover} decorative />
                          ) : (
                            <span className="grid size-full place-items-center text-on-surface-variant">
                              <Icon name="albums" className="size-3.5" />
                            </span>
                          )}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-label-large font-medium">{album.title}</span>
                        <span className="text-label-small tabular-nums opacity-75">{albumPhotos.length}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="mt-auto flex flex-col gap-2 rounded-shape-large bg-surface-container-high/80 p-3">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-label-medium font-medium text-on-surface">Library storage</span>
                <span className="text-label-small tabular-nums text-on-surface-variant">
                  {totalStorageMb.toFixed(1)} MB
                </span>
              </div>
              <LinearProgress value={storagePercent} aria-label="Library storage used" />
              <span className="text-label-small tabular-nums text-on-surface-variant">
                {activePhotos.length} photos · 2 GB quota
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Main workspace column */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {/* Compact mobile top header */}
        <header className="flex shrink-0 items-center gap-2 px-3.5 py-2.5 @2xl/shell:hidden">
          {mark}
          <span className="min-w-0 flex-1 truncate font-brand text-title-large font-semibold">{brandName}</span>
          <Button size="icon-sm" variant="standard" aria-label="New album" onClick={openNewAlbumDialog}>
            <Icon name="folderPlus" />
          </Button>
          <Button size="sm" variant="filled" icon={<Icon name="upload" />} onClick={() => fileInputRef.current?.click()}>
            Add
          </Button>
        </header>

        {/* Rounded gallery canvas */}
        <main
          aria-label={heading}
          onDragEnter={(event) => {
            if (!event.dataTransfer?.types.includes("Files")) return;
            event.preventDefault();
            dragDepth.current += 1;
            setDraggingOver(true);
          }}
          onDragOver={(event) => {
            if (!event.dataTransfer?.types.includes("Files")) return;
            event.preventDefault();
          }}
          onDragLeave={(event) => {
            if (!event.dataTransfer?.types.includes("Files")) return;
            event.preventDefault();
            dragDepth.current = Math.max(0, dragDepth.current - 1);
            if (dragDepth.current === 0) setDraggingOver(false);
          }}
          onDrop={(event) => {
            event.preventDefault();
            dragDepth.current = 0;
            setDraggingOver(false);
            if (event.dataTransfer?.files?.length) void handleUploadFiles(event.dataTransfer.files);
          }}
          className="@container/main relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-t-shape-extra-large bg-surface @2xl/shell:my-3 @2xl/shell:me-3 @2xl/shell:rounded-shape-extra-large"
        >
          {/* Drag-and-drop overlay */}
          {draggingOver && (
            <div className="pointer-events-none absolute inset-3 z-30 flex flex-col items-center justify-center gap-3 rounded-shape-extra-large border-2 border-dashed border-primary bg-primary-container/85 p-6 text-center text-on-primary-container backdrop-blur-xs">
              <Shape name="flower" className="size-16 text-primary" />
              <p className="font-brand text-title-large font-semibold">
                Drop photos to add to {activeAlbum ? activeAlbum.title : "Library"}
              </p>
              <p className="text-body-medium">Supports PNG, JPG, WebP, AVIF, and SVG images.</p>
            </div>
          )}

          {/* Streamlined Gallery Header */}
          <div className="flex shrink-0 flex-col gap-2.5 border-b border-outline-variant/50 px-4 pt-3.5 pb-3 @xl/main:px-6 @xl/main:pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex min-w-0 items-center gap-2">
                {section === "albums" && activeAlbum && (
                  <Button
                    size="icon-sm"
                    variant="standard"
                    aria-label="Back to albums"
                    onClick={() => {
                      setActiveAlbumId(null);
                      setSelectedIds(new Set());
                    }}
                  >
                    <Icon name="back" />
                  </Button>
                )}
                <div className="flex min-w-0 items-baseline gap-2.5">
                  <h2 className="truncate font-brand text-headline-small font-bold tracking-tight text-on-surface @xl/main:text-headline-medium">
                    {heading}
                  </h2>
                  <span className="shrink-0 text-label-medium tabular-nums text-on-surface-variant">
                    {inAlbumsOverview
                      ? `${albums.length} ${albums.length === 1 ? "album" : "albums"}`
                      : `${visiblePhotos.length} ${visiblePhotos.length === 1 ? "photo" : "photos"}`}
                  </span>
                </div>
              </div>

              <div className="flex w-full flex-col gap-2 @lg/main:flex-row @lg/main:items-center @lg/main:justify-end @xl/main:w-auto">
                {!inAlbumsOverview && (
                  <TextField
                    label="Search photos"
                    variant="pill"
                    size="sm"
                    value={query}
                    onValueChange={(value) => setQuery(String(value))}
                    leadingIcon={<Icon name="search" />}
                    clearable
                    onClear={() => setQuery("")}
                    className="min-w-0 flex-1 @xl/main:w-60 @xl/main:flex-none"
                  />
                )}

                <div className="flex items-center justify-between gap-1.5 @lg/main:justify-end">
                  {inAlbumsOverview ? (
                    <Button size="sm" variant="filled" icon={<Icon name="plus" />} onClick={openNewAlbumDialog}>
                      New album
                    </Button>
                  ) : (
                    <>
                      <div className="flex items-center gap-1.5">
                        <Button
                          size="xs"
                          variant={selectMode || selectedIds.size > 0 ? "tonal" : "outlined"}
                          icon={<Icon name="selectBox" className="size-4" />}
                          aria-pressed={selectMode || selectedIds.size > 0}
                          onClick={() => {
                            if (selectMode || selectedIds.size > 0) clearSelection();
                            else setSelectMode(true);
                          }}
                        >
                          {selectedIds.size > 0 ? `${selectedIds.size} selected` : "Select"}
                        </Button>

                        <Menu>
                          <MenuTrigger
                            render={
                              <Button
                                size="xs"
                                variant="outlined"
                                icon={<Icon name="sort" className="size-4" />}
                                aria-label={`Sort photos: ${SORT_LABELS[sort]}`}
                              />
                            }
                          >
                            <span className="hidden @lg/main:inline">{SORT_LABELS[sort]}</span>
                            <span className="@lg/main:hidden">Sort</span>
                          </MenuTrigger>
                          <MenuContent align="end">
                            {(Object.keys(SORT_LABELS) as GallerySort[]).map((option) => (
                              <MenuItem
                                key={option}
                                icon={sort === option ? <Icon name="check" /> : undefined}
                                onClick={() => setSort(option)}
                              >
                                {SORT_LABELS[option]}
                              </MenuItem>
                            ))}
                          </MenuContent>
                        </Menu>
                      </div>

                      <ConnectedButtonGroup
                        aria-label="Grid density"
                        size="xs"
                        value={[density]}
                        onValueChange={(next) => {
                          const picked = next[0] as GalleryDensity | undefined;
                          if (picked) setDensity(picked);
                        }}
                      >
                        <ConnectedButton value="comfortable" aria-label="Comfortable grid">
                          <Icon name="comfortable" className="size-4" />
                        </ConnectedButton>
                        <ConnectedButton value="compact" aria-label="Compact grid">
                          <Icon name="compact" className="size-4" />
                        </ConnectedButton>
                      </ConnectedButtonGroup>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Category FilterChips strip + Slideshow trigger */}
            {!inAlbumsOverview && (
              <div className="flex items-center justify-between gap-2">
                <div
                  role="group"
                  aria-label="Filter photos by category"
                  className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                >
                  {tagFilters.map((tag) => (
                    <FilterChip
                      key={tag}
                      pressed={activeTag === tag}
                      onPressedChange={() => setActiveTag(tag)}
                    >
                      {tag}
                    </FilterChip>
                  ))}
                </div>

                {visiblePhotos.length > 1 && (
                  <Button
                    size="xs"
                    variant="tonal"
                    icon={<Icon name="play" className="size-3.5" />}
                    onClick={() => openViewer(visiblePhotos[0]!.id, null, true)}
                    className="hidden shrink-0 @lg/main:inline-flex"
                  >
                    Slideshow
                  </Button>
                )}
              </div>
            )}
          </div>

          {/* Scrollable gallery content */}
          <div className="relative flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-4 pt-4 pb-24 @xl/main:px-6 @xl/main:pt-5">
            {/* Upload error alert */}
            {uploadError && (
              <div
                role="alert"
                className="flex items-center justify-between gap-2 rounded-shape-large bg-error-container px-4 py-2.5 text-body-medium text-on-error-container"
              >
                <span>{uploadError}</span>
                <Button
                  size="icon-xs"
                  variant="standard"
                  aria-label="Dismiss upload error"
                  className="text-on-error-container"
                  onClick={() => setUploadError(null)}
                >
                  <Icon name="close" className="size-4" />
                </Button>
              </div>
            )}

            {/* Status banner with optional Undo */}
            {banner && (
              <div
                role="status"
                className="flex items-center justify-between gap-3 rounded-shape-large bg-inverse-surface px-4 py-2.5 text-body-medium text-inverse-on-surface"
              >
                <span>{banner.message}</span>
                <div className="flex shrink-0 items-center gap-1">
                  {banner.undo && (
                    <Button
                      size="xs"
                      variant="text"
                      className="text-inverse-primary"
                      onClick={() => {
                        const fn = banner.undo;
                        setBanner(null);
                        fn?.();
                      }}
                    >
                      Undo
                    </Button>
                  )}
                  <Button
                    size="icon-xs"
                    variant="standard"
                    aria-label="Dismiss status message"
                    className="text-inverse-on-surface"
                    onClick={() => setBanner(null)}
                  >
                    <Icon name="close" className="size-4" />
                  </Button>
                </div>
              </div>
            )}

            {/* Album detail hero banner */}
            {section === "albums" && activeAlbum && (
              <div className="relative flex flex-wrap items-center justify-between gap-4 overflow-hidden rounded-shape-extra-large border border-outline-variant/60 bg-surface-container-low p-4 @xl/main:p-5">
                {visiblePhotos[0] && (
                  <div className="pointer-events-none absolute inset-0 overflow-hidden opacity-15">
                    <PhotoArtwork photo={visiblePhotos[0]} decorative className="scale-110 blur-2xl" />
                  </div>
                )}
                <div className="relative flex min-w-0 items-center gap-3.5">
                  {visiblePhotos[0] && (
                    <div className="hidden size-16 shrink-0 overflow-hidden rounded-shape-large shadow-elevation-1 @sm/main:block">
                      <PhotoArtwork photo={visiblePhotos[0]} decorative />
                    </div>
                  )}
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <p className="text-body-medium text-on-surface-variant">
                      {activeAlbum.description ?? "Curated photo album"}
                    </p>
                    <span className="text-label-medium tabular-nums text-on-surface-variant">
                      {visiblePhotos.length} {visiblePhotos.length === 1 ? "photo" : "photos"}
                    </span>
                  </div>
                </div>
                <div className="relative flex shrink-0 items-center gap-2">
                  {visiblePhotos.length > 0 && (
                    <Button
                      size="sm"
                      variant="filled"
                      icon={<Icon name="play" className="size-4" />}
                      onClick={() => openViewer(visiblePhotos[0]!.id, null, true)}
                    >
                      Play slideshow
                    </Button>
                  )}
                  <Button size="sm" variant="tonal" icon={<Icon name="upload" className="size-4" />} onClick={() => fileInputRef.current?.click()}>
                    Add photos
                  </Button>
                </div>
              </div>
            )}

            {/* Material 3 Expressive Memories Carousel in Library */}
            {showMemories && (
              <section aria-label="Memories" className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-on-surface-variant">
                    <Icon name="sparkles" className="size-4 text-primary" />
                    <h3 className="font-brand text-title-small font-semibold text-on-surface">Memories</h3>
                  </div>
                  <span className="text-label-small text-on-surface-variant">Drag or click to explore</span>
                </div>

                <Carousel aria-label="Memories and highlights" layout="multi-browse" height="10.25rem" controls={false}>
                  {memories.map((memory) => (
                    <CarouselItem key={memory.id} className="group/mem">
                      <PhotoArtwork
                        photo={memory.cover}
                        decorative
                        className="transition-transform spring-spatial-default group-hover/mem:scale-[1.04]"
                      />
                      <button
                        type="button"
                        aria-label={`Open ${memory.title} memory`}
                        onClick={memory.onOpen}
                        className="focus-ring absolute inset-0 cursor-pointer rounded-shape-extra-large outline-none focus-visible:outline-offset-[-3px]"
                      />
                      <Button
                        size="icon-xs"
                        variant="standard"
                        aria-label={`Play ${memory.title} slideshow`}
                        onClick={() => openViewer(memory.cover.id, memory.photoIds, true)}
                        className="absolute end-2.5 top-2.5 z-10 bg-scrim/45 text-surface-container-lowest opacity-0 backdrop-blur-xs transition-opacity spring-effects-fast hover:bg-scrim/65 group-hover/mem:opacity-100 group-focus-within/mem:opacity-100 dark:text-on-surface"
                      >
                        <Icon name="play" className="size-3.5" />
                      </Button>
                      <div
                        data-slot="carousel-label"
                        className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col gap-0.5 bg-linear-to-t from-scrim/85 via-scrim/35 to-transparent p-3.5 pt-10 text-surface-container-lowest dark:text-on-surface"
                      >
                        <span className="text-label-small tracking-wide uppercase opacity-80">{memory.eyebrow}</span>
                        <span className="truncate font-brand text-title-medium font-semibold leading-tight">
                          {memory.title}
                        </span>
                        <span className="text-label-small tabular-nums opacity-85">{memory.subtitle}</span>
                      </div>
                    </CarouselItem>
                  ))}
                </Carousel>
              </section>
            )}

            {/* Albums overview grid (editorial 1+2 bento covers) */}
            {inAlbumsOverview ? (
              albums.length === 0 ? (
                <div className="my-auto flex flex-col items-center justify-center gap-3 py-14 text-center">
                  <span className="relative grid size-20 place-items-center text-secondary-container">
                    <Shape name="cookie-9" className="size-20" />
                    <Icon name="albums" className="absolute size-8 text-on-secondary-container" />
                  </span>
                  <div className="flex max-w-sm flex-col gap-1">
                    <h3 className="font-brand text-title-large font-semibold text-on-surface">No albums yet</h3>
                    <p className="text-body-medium text-on-surface-variant">
                      Group trips, shoots, and favorite shots into shared collections.
                    </p>
                  </div>
                  <Button size="sm" variant="filled" icon={<Icon name="plus" />} onClick={openNewAlbumDialog}>
                    Create first album
                  </Button>
                </div>
              ) : (
                <ul className="grid grid-cols-1 gap-4 @md/main:grid-cols-2 @3xl/main:grid-cols-3">
                  {albums.map((album) => {
                    const albumPhotos = activePhotos.filter((photo) => photo.albumIds.includes(album.id));
                    const covers = albumPhotos.slice(0, 3);
                    return (
                      <li
                        key={album.id}
                        className="group relative flex flex-col overflow-hidden rounded-shape-extra-large border border-outline-variant/60 bg-surface-container-low transition-[border-color,background-color,box-shadow] spring-effects-fast hover:border-outline-variant hover:bg-surface-container hover:shadow-elevation-1"
                      >
                        {/* Editorial 1-large + 2-stacked bento mosaic cover */}
                        <div className="relative grid aspect-[16/10] grid-cols-3 grid-rows-2 gap-0.5 overflow-hidden bg-surface-container">
                          {covers.length === 0 ? (
                            <div className="col-span-3 row-span-2 flex flex-col items-center justify-center gap-2 text-on-surface-variant">
                              <Shape name="flower" className="size-12 text-secondary-container" />
                              <span className="text-label-medium">Empty album</span>
                            </div>
                          ) : covers.length === 1 ? (
                            <div className="col-span-3 row-span-2 overflow-hidden">
                              <PhotoArtwork photo={covers[0]!} decorative className="transition-transform spring-spatial-default group-hover:scale-[1.03]" />
                            </div>
                          ) : covers.length === 2 ? (
                            <>
                              <div className="col-span-2 row-span-2 overflow-hidden">
                                <PhotoArtwork photo={covers[0]!} decorative className="transition-transform spring-spatial-default group-hover:scale-[1.03]" />
                              </div>
                              <div className="col-span-1 row-span-2 overflow-hidden">
                                <PhotoArtwork photo={covers[1]!} decorative className="transition-transform spring-spatial-default group-hover:scale-[1.03]" />
                              </div>
                            </>
                          ) : (
                            <>
                              <div className="col-span-2 row-span-2 overflow-hidden">
                                <PhotoArtwork photo={covers[0]!} decorative className="transition-transform spring-spatial-default group-hover:scale-[1.03]" />
                              </div>
                              <div className="col-span-1 row-span-1 overflow-hidden">
                                <PhotoArtwork photo={covers[1]!} decorative className="transition-transform spring-spatial-default group-hover:scale-[1.03]" />
                              </div>
                              <div className="col-span-1 row-span-1 overflow-hidden">
                                <PhotoArtwork photo={covers[2]!} decorative className="transition-transform spring-spatial-default group-hover:scale-[1.03]" />
                              </div>
                            </>
                          )}

                          {albumPhotos.length > 0 && (
                            <Button
                              size="icon-xs"
                              variant="standard"
                              aria-label={`Play ${album.title} slideshow`}
                              onClick={() => openViewer(albumPhotos[0]!.id, albumPhotos.map((p) => p.id), true)}
                              className="absolute end-2.5 bottom-2.5 z-10 bg-scrim/50 text-surface-container-lowest opacity-0 backdrop-blur-xs transition-opacity spring-effects-fast hover:bg-scrim/70 group-hover:opacity-100 group-focus-within:opacity-100 dark:text-on-surface"
                            >
                              <Icon name="play" className="size-3.5" />
                            </Button>
                          )}
                        </div>

                        <div className="flex items-start justify-between gap-2 p-4">
                          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                            <button
                              type="button"
                              onClick={() => setActiveAlbumId(album.id)}
                              className="focus-ring truncate rounded-shape-small text-start font-brand text-title-medium font-semibold text-on-surface outline-none after:absolute after:inset-0 after:rounded-shape-extra-large after:content-['']"
                            >
                              {album.title}
                            </button>
                            {album.description && (
                              <p className="line-clamp-1 text-body-small text-on-surface-variant">{album.description}</p>
                            )}
                            <span className="mt-0.5 text-label-small tabular-nums text-on-surface-variant">
                              {albumPhotos.length} {albumPhotos.length === 1 ? "photo" : "photos"}
                            </span>
                          </div>
                          <Menu>
                            <MenuTrigger
                              render={
                                <Button
                                  size="icon-xs"
                                  variant="standard"
                                  aria-label={`Album options for ${album.title}`}
                                  className="relative z-10"
                                />
                              }
                            >
                              <Icon name="more" />
                            </MenuTrigger>
                            <MenuContent align="end">
                              <MenuItem icon={<Icon name="photos" />} onClick={() => setActiveAlbumId(album.id)}>
                                Open album
                              </MenuItem>
                              {albumPhotos.length > 0 && (
                                <MenuItem
                                  icon={<Icon name="play" />}
                                  onClick={() => openViewer(albumPhotos[0]!.id, albumPhotos.map((p) => p.id), true)}
                                >
                                  Play slideshow
                                </MenuItem>
                              )}
                              <MenuItem
                                icon={<Icon name="rename" />}
                                onClick={() => {
                                  setRenameAlbumId(album.id);
                                  setRenameAlbumValue(album.title);
                                  setRenameAlbumError(null);
                                }}
                              >
                                Rename album
                              </MenuItem>
                              <MenuSeparator />
                              <MenuItem
                                icon={<Icon name="trash" />}
                                className="text-error"
                                onClick={() => deleteAlbum(album.id)}
                              >
                                Delete album
                              </MenuItem>
                            </MenuContent>
                          </Menu>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )
            ) : visiblePhotos.length === 0 ? (
              /* Empty states for photo views */
              <div className="my-auto flex flex-col items-center justify-center gap-3 py-14 text-center">
                <span className="relative grid size-20 place-items-center text-secondary-container">
                  <Shape
                    name={hasFilters ? "ghostish" : section === "favorites" ? "heart" : section === "archive" ? "cookie-7" : "flower"}
                    className="size-20"
                  />
                  <Icon
                    name={hasFilters ? "search" : section === "favorites" ? "heart" : section === "archive" ? "archive" : "photos"}
                    className="absolute size-8 text-on-secondary-container"
                  />
                </span>
                <div className="flex max-w-sm flex-col gap-1">
                  <h3 className="font-brand text-title-large font-semibold text-on-surface">
                    {hasFilters
                      ? "No matching photos"
                      : section === "favorites"
                        ? "No favorites yet"
                        : section === "archive"
                          ? "Archive is empty"
                          : activeAlbum
                            ? `"${activeAlbum.title}" has no photos`
                            : "Your gallery is empty"}
                  </h3>
                  <p className="text-body-medium text-on-surface-variant">
                    {hasFilters
                      ? "Try clearing your search or choosing another category filter."
                      : section === "favorites"
                        ? "Tap the heart on any photo to collect your best shots here."
                        : section === "archive"
                          ? "Archived photos stay hidden from your main library until you restore them."
                          : "Drop images here or add photos from your device."}
                  </p>
                </div>
                <div className="mt-1 flex flex-wrap justify-center gap-2">
                  {hasFilters ? (
                    <Button
                      size="sm"
                      variant="tonal"
                      onClick={() => {
                        setQuery("");
                        setActiveTag("All");
                      }}
                    >
                      Clear filters
                    </Button>
                  ) : (
                    section !== "archive" && (
                      <Button size="sm" variant="filled" icon={<Icon name="upload" />} onClick={() => fileInputRef.current?.click()}>
                        Add photos
                      </Button>
                    )
                  )}
                </div>
              </div>
            ) : isChronologicalLibrary ? (
              /* Chronological date-grouped editorial bento spreads in Library */
              <div className="flex flex-col gap-7">
                {groupedPhotos.map((group, groupIndex) => {
                  const useBento = density === "comfortable" && (group.photos.length === 4 || group.photos.length === 3);
                  const mirrored = groupIndex % 2 === 1;
                  return (
                    <section key={group.label} aria-label={group.label} className="flex flex-col gap-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-brand text-title-medium font-semibold text-on-surface">{group.label}</h3>
                        <span className="text-label-medium tabular-nums text-on-surface-variant">
                          {group.photos.length} {group.photos.length === 1 ? "photo" : "photos"}
                        </span>
                      </div>
                      <ul
                        className={cn(
                          "grid",
                          density === "compact"
                            ? "grid-cols-3 gap-1.5 @sm/main:grid-cols-4 @xl/main:grid-cols-5 @3xl/main:grid-cols-6"
                            : useBento
                              ? "grid-cols-2 auto-rows-[9.5rem] gap-2.5 @lg/main:auto-rows-[10.5rem] @2xl/main:grid-cols-12"
                              : "grid-cols-2 gap-2.5 @lg/main:grid-cols-3",
                        )}
                      >
                        {group.photos.map((photo, idx) =>
                          renderPhotoTile(photo, useBento ? bentoSpanClass(group.photos.length, idx, mirrored) : ""),
                        )}
                      </ul>
                    </section>
                  );
                })}
              </div>
            ) : (
              /* Flat adaptive grid for Favorites, Album detail, Archive, Search, and custom sorts */
              <ul
                className={cn(
                  "grid",
                  density === "compact"
                    ? "grid-cols-3 gap-1.5 @sm/main:grid-cols-4 @xl/main:grid-cols-5 @3xl/main:grid-cols-6"
                    : "grid-cols-2 gap-2.5 @lg/main:grid-cols-3",
                )}
              >
                {visiblePhotos.map((photo) => renderPhotoTile(photo))}
              </ul>
            )}
          </div>

          {/* Floating Material 3 Expressive contextual multi-selection Toolbar */}
          {selectedIds.size > 0 && (
            <div className="pointer-events-none absolute inset-x-3 bottom-4 z-20 flex justify-center">
              <Toolbar
                variant="floating"
                color="vibrant"
                aria-label="Photo selection actions"
                className="pointer-events-auto h-auto max-w-full flex-wrap justify-center gap-1 px-2.5 py-2"
              >
                <span className="px-2 text-label-large font-semibold tabular-nums">
                  {selectedIds.size} selected
                </span>
                <ToolbarButton
                  render={<Button size="xs" variant="standard" className="text-current" />}
                  onClick={toggleSelectAll}
                >
                  {allVisibleSelected ? "None" : "All"}
                </ToolbarButton>
                <ToolbarSeparator orientation="vertical" />

                {section === "archive" ? (
                  <>
                    <ToolbarButton
                      render={
                        <Button
                          size="xs"
                          variant="standard"
                          icon={<Icon name="restore" className="size-4" />}
                          className="text-current"
                        />
                      }
                      onClick={() => setArchiveState(Array.from(selectedIds), false)}
                    >
                      Restore
                    </ToolbarButton>
                    <ToolbarButton
                      render={
                        <Button
                          size="xs"
                          variant="standard"
                          icon={<Icon name="trash" className="size-4" />}
                          className="text-current"
                        />
                      }
                      onClick={() => setDeleteIds(Array.from(selectedIds))}
                    >
                      Delete
                    </ToolbarButton>
                  </>
                ) : (
                  <>
                    <ToolbarButton
                      render={
                        <Button
                          size="icon-sm"
                          variant="standard"
                          aria-label={allSelectedFavorited ? "Remove selected from favorites" : "Favorite selected"}
                        />
                      }
                      onClick={() => toggleFavorite(Array.from(selectedIds))}
                    >
                      <Icon name={allSelectedFavorited ? "heartFilled" : "heart"} className="size-5" />
                    </ToolbarButton>
                    <ToolbarButton
                      render={<Button size="icon-sm" variant="standard" aria-label="Add selected to album" />}
                      onClick={() => {
                        setAlbumPickerIds(Array.from(selectedIds));
                        setInlineAlbumTitle("");
                      }}
                    >
                      <Icon name="albums" className="size-5" />
                    </ToolbarButton>
                    {section === "albums" && activeAlbum && (
                      <ToolbarButton
                        render={<Button size="xs" variant="standard" className="text-current" />}
                        onClick={() => {
                          assignToAlbum(Array.from(selectedIds), activeAlbum.id, "remove");
                          clearSelection();
                        }}
                      >
                        Remove
                      </ToolbarButton>
                    )}
                    <ToolbarButton
                      render={<Button size="icon-sm" variant="standard" aria-label="Download selected" />}
                      onClick={() => downloadPhotos(selectedPhotos)}
                    >
                      <Icon name="download" className="size-5" />
                    </ToolbarButton>
                    <ToolbarButton
                      render={<Button size="icon-sm" variant="standard" aria-label="Archive selected" />}
                      onClick={() => setArchiveState(Array.from(selectedIds), true)}
                    >
                      <Icon name="archive" className="size-5" />
                    </ToolbarButton>
                  </>
                )}

                <ToolbarSeparator orientation="vertical" />
                <ToolbarButton
                  render={<Button size="icon-sm" variant="standard" aria-label="Clear selection" />}
                  onClick={clearSelection}
                >
                  <Icon name="close" className="size-5" />
                </ToolbarButton>
              </Toolbar>
            </div>
          )}
        </main>

        {/* Compact bottom NavigationBar */}
        <NavigationBar aria-label="Gallery bottom navigation" className="shrink-0 @2xl/shell:hidden">
          {navSections.map((entry) => (
            <NavigationBarItem
              key={entry.id}
              render={<button type="button" />}
              icon={<Icon name={entry.icon} />}
              label={entry.label}
              badge={entry.id === "favorites" && favoritesCount > 0 ? favoritesCount : undefined}
              active={section === entry.id}
              onClick={() => switchSection(entry.id)}
            />
          ))}
        </NavigationBar>
      </div>

      {/* Cinematic Fullscreen Lightbox Viewer Dialog */}
      <Dialog open={viewerPhoto !== null} onOpenChange={(open) => !open && closeViewer()}>
        <DialogContent className="dark fixed inset-0 h-dvh w-screen max-w-none rounded-none border-0 bg-surface-container-lowest p-0 text-on-surface shadow-none">
          {viewerPhoto && (
            <div className="relative flex h-full flex-col overflow-hidden">
              {/* Ambient color-reactive photo backdrop */}
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
                <PhotoArtwork
                  photo={viewerPhoto}
                  eager
                  decorative
                  className="scale-115 opacity-30 blur-3xl saturate-125"
                />
                <div className="absolute inset-0 bg-scrim/65" />
              </div>

              {/* Top lightbox toolbar */}
              <div className="relative z-10 flex shrink-0 items-center justify-between gap-2 border-b border-outline-variant/30 bg-surface-container-low/75 px-3 py-2.5 backdrop-blur-md sm:px-5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <DialogClose render={<Button size="icon-sm" variant="standard" aria-label="Close fullscreen viewer" />}>
                    <Icon name="close" />
                  </DialogClose>
                  <div className="flex min-w-0 flex-col">
                    <div className="flex items-center gap-2">
                      <DialogTitle className="truncate text-title-medium text-on-surface">
                        {viewerPhoto.title}
                      </DialogTitle>
                      {slideshowPlaying && (
                        <span className="shrink-0 rounded-shape-full bg-primary-container px-2 py-0.5 text-label-small text-on-primary-container">
                          Playing
                        </span>
                      )}
                    </div>
                    <DialogDescription className="truncate text-label-small text-on-surface-variant">
                      {viewerIndex + 1} / {viewerPhotos.length} · {viewerPhoto.location}
                    </DialogDescription>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  {viewerPhotos.length > 1 && (
                    <Button
                      size="icon-sm"
                      variant={slideshowPlaying ? "tonal" : "standard"}
                      aria-label={slideshowPlaying ? "Pause slideshow" : "Play slideshow"}
                      aria-pressed={slideshowPlaying}
                      onClick={() => setSlideshowPlaying((p) => !p)}
                    >
                      <Icon name={slideshowPlaying ? "pause" : "play"} className="size-4.5" />
                    </Button>
                  )}
                  <Button
                    size="icon-sm"
                    variant="standard"
                    aria-label="Rotate photo"
                    onClick={() => setRotation((deg) => (deg + 90) % 360)}
                  >
                    <Icon name="rotateCw" className="size-4.5" />
                  </Button>
                  <Button
                    size="icon-sm"
                    variant="standard"
                    aria-label={viewerPhoto.favorite ? "Remove from favorites" : "Add to favorites"}
                    aria-pressed={Boolean(viewerPhoto.favorite)}
                    className={viewerPhoto.favorite ? "text-tertiary-fixed" : undefined}
                    onClick={() => toggleFavorite([viewerPhoto.id])}
                  >
                    <Icon name={viewerPhoto.favorite ? "heartFilled" : "heart"} />
                  </Button>
                  <Button
                    size="icon-sm"
                    variant="standard"
                    aria-label="Organize albums"
                    onClick={() => {
                      setSlideshowPlaying(false);
                      setAlbumPickerIds([viewerPhoto.id]);
                      setInlineAlbumTitle("");
                    }}
                  >
                    <Icon name="albums" />
                  </Button>
                  <Button
                    size="icon-sm"
                    variant="standard"
                    aria-label="Download photo"
                    onClick={() => downloadPhotos([viewerPhoto])}
                  >
                    <Icon name="download" />
                  </Button>
                  <Button
                    size="icon-sm"
                    variant={infoOpen ? "tonal" : "standard"}
                    aria-label="Photo details"
                    aria-pressed={infoOpen}
                    onClick={() => setInfoOpen((open) => !open)}
                  >
                    <Icon name="info" />
                  </Button>
                  {viewerPhoto.archived ? (
                    <Button
                      size="icon-sm"
                      variant="standard"
                      aria-label="Delete photo permanently"
                      className="text-error"
                      onClick={() => setDeleteIds([viewerPhoto.id])}
                    >
                      <Icon name="trash" />
                    </Button>
                  ) : (
                    <Button
                      size="icon-sm"
                      variant="standard"
                      aria-label="Archive photo"
                      onClick={() => setArchiveState([viewerPhoto.id], true)}
                    >
                      <Icon name="archive" />
                    </Button>
                  )}
                </div>
              </div>

              {/* Main lightbox stage + pro EXIF & editable metadata panel */}
              <div className="relative z-10 flex min-h-0 flex-1 overflow-hidden">
                <div
                  className={cn(
                    "relative flex min-w-0 flex-1 items-center justify-center overflow-hidden p-4 sm:p-8",
                    zoom > 100 && (panning ? "cursor-grabbing" : "cursor-grab"),
                  )}
                  onDoubleClick={() => {
                    setSlideshowPlaying(false);
                    setZoom((z) => (z > 100 ? 100 : 200));
                  }}
                  onPointerDown={(event) => {
                    if (zoom <= 100 || event.button !== 0) return;
                    if ((event.target as HTMLElement).closest("button")) return;
                    event.currentTarget.setPointerCapture(event.pointerId);
                    setPanning(true);
                    panOriginRef.current = { x: event.clientX, y: event.clientY, startX: pan.x, startY: pan.y };
                  }}
                  onPointerMove={(event) => {
                    if (!panOriginRef.current) return;
                    const dx = event.clientX - panOriginRef.current.x;
                    const dy = event.clientY - panOriginRef.current.y;
                    setPan({
                      x: Math.max(-320, Math.min(320, panOriginRef.current.startX + dx)),
                      y: Math.max(-240, Math.min(240, panOriginRef.current.startY + dy)),
                    });
                  }}
                  onPointerUp={() => {
                    panOriginRef.current = null;
                    setPanning(false);
                  }}
                  onPointerCancel={() => {
                    panOriginRef.current = null;
                    setPanning(false);
                  }}
                >
                  {viewerPhotos.length > 1 && (
                    <Button
                      size="icon"
                      variant="elevated"
                      aria-label="Previous photo"
                      onClick={() => stepViewer(-1)}
                      className="absolute start-3 top-1/2 z-10 -translate-y-1/2 sm:start-5"
                    >
                      <Icon name="chevronLeft" />
                    </Button>
                  )}

                  <div
                    className={cn(
                      "relative flex max-h-full max-w-5xl items-center justify-center overflow-hidden rounded-shape-large shadow-elevation-3",
                      !panning && "transition-transform spring-spatial-fast",
                    )}
                    style={{
                      width: viewerPhoto.aspect === "portrait" ? "min(100%, 30rem)" : "min(100%, 56rem)",
                      aspectRatio:
                        viewerPhoto.aspect === "portrait"
                          ? "3 / 4"
                          : viewerPhoto.aspect === "square"
                            ? "1 / 1"
                            : viewerPhoto.aspect === "wide"
                              ? "16 / 10"
                              : "4 / 3",
                      transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom / 100}) rotate(${rotation}deg)`,
                    }}
                  >
                    <PhotoArtwork photo={viewerPhoto} eager />
                  </div>

                  {viewerPhotos.length > 1 && (
                    <Button
                      size="icon"
                      variant="elevated"
                      aria-label="Next photo"
                      onClick={() => stepViewer(1)}
                      className="absolute end-3 top-1/2 z-10 -translate-y-1/2 sm:end-5"
                    >
                      <Icon name="chevronRight" />
                    </Button>
                  )}
                </div>

                {/* Toggleable EXIF, editable caption, tags & albums drawer */}
                {infoOpen && (
                  <aside
                    aria-label="Photo information"
                    className="absolute inset-y-0 end-0 z-20 flex w-84 max-w-[88vw] flex-col gap-4 overflow-y-auto border-s border-outline-variant/40 bg-surface-container-low/95 p-5 backdrop-blur-md lg:static"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="font-brand text-title-medium font-semibold text-on-surface">Details</h3>
                      <Button size="icon-xs" variant="standard" aria-label="Hide details" onClick={() => setInfoOpen(false)}>
                        <Icon name="close" className="size-4" />
                      </Button>
                    </div>

                    {/* Editable Caption */}
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center justify-between">
                        <span className="text-label-small text-on-surface-variant">Caption</span>
                        {!editingCaption && (
                          <Button
                            size="xs"
                            variant="text"
                            onClick={() => {
                              setCaptionDraft(viewerPhoto.caption ?? "");
                              setEditingCaption(true);
                            }}
                          >
                            Edit
                          </Button>
                        )}
                      </div>
                      {editingCaption ? (
                        <form
                          onSubmit={(event) => {
                            event.preventDefault();
                            updatePhotoMeta(viewerPhoto.id, { caption: captionDraft.trim() || undefined });
                            setEditingCaption(false);
                          }}
                          className="flex flex-col gap-2"
                        >
                          <TextField
                            label="Photo caption"
                            variant="outlined"
                            size="sm"
                            value={captionDraft}
                            onValueChange={(value) => setCaptionDraft(String(value))}
                            autoFocus
                          />
                          <div className="flex justify-end gap-1.5">
                            <Button type="button" size="xs" variant="text" onClick={() => setEditingCaption(false)}>
                              Cancel
                            </Button>
                            <Button type="submit" size="xs" variant="filled">
                              Save
                            </Button>
                          </div>
                        </form>
                      ) : (
                        <p className="text-body-medium text-pretty text-on-surface-variant">
                          {viewerPhoto.caption || "Add a caption to describe this shot."}
                        </p>
                      )}
                    </div>

                    <Divider />

                    {/* Structured Camera & Exposure Cards */}
                    <div className="flex flex-col gap-3">
                      <div className="flex items-start gap-2.5">
                        <Icon name="camera" className="mt-0.5 size-4.5 shrink-0 text-primary" />
                        <div className="flex min-w-0 flex-col">
                          <span className="text-label-small text-on-surface-variant">Camera</span>
                          <span className="text-body-medium font-medium text-on-surface">{viewerPhoto.camera}</span>
                          <span className="text-body-small tabular-nums text-on-surface-variant">
                            {viewerPhoto.dimensions} · {viewerPhoto.fileSize}
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-1.5">
                        {parseExposureParts(viewerPhoto.exposure).map((spec) => (
                          <div
                            key={spec.label}
                            className="flex flex-col gap-0.5 rounded-shape-medium bg-surface-container px-2.5 py-2"
                          >
                            <span className="text-label-small text-on-surface-variant">{spec.label}</span>
                            <span className="truncate text-label-large font-semibold tabular-nums text-on-surface">
                              {spec.value}
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="flex items-start gap-2.5">
                        <Icon name="pin" className="mt-0.5 size-4.5 shrink-0 text-primary" />
                        <div className="flex flex-col">
                          <span className="text-label-small text-on-surface-variant">Location & Date</span>
                          <span className="text-body-medium text-on-surface">{viewerPhoto.location}</span>
                          <span className="text-body-small tabular-nums text-on-surface-variant">
                            {formatDate(viewerPhoto.capturedAt)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <Divider />

                    {/* Interactive Tags */}
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center gap-1.5 text-on-surface">
                        <Icon name="tag" className="size-4 text-on-surface-variant" />
                        <h4 className="text-title-small">Tags</h4>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {viewerPhoto.tags.map((tag) => (
                          <span
                            key={tag}
                            className="inline-flex items-center gap-1 rounded-shape-full bg-surface-container-high ps-2.5 pe-1.5 py-0.5 text-label-medium text-on-surface"
                          >
                            {tag}
                            <button
                              type="button"
                              aria-label={`Remove tag ${tag}`}
                              onClick={() =>
                                updatePhotoMeta(viewerPhoto.id, {
                                  tags: viewerPhoto.tags.filter((entry) => entry !== tag),
                                })
                              }
                              className="focus-ring inline-flex size-4 cursor-pointer items-center justify-center rounded-shape-full text-on-surface-variant hover:text-on-surface"
                            >
                              <Icon name="close" className="size-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                      <form
                        onSubmit={(event) => {
                          event.preventDefault();
                          const next = tagDraft.trim();
                          if (!next) return;
                          if (!viewerPhoto.tags.some((t) => t.toLowerCase() === next.toLowerCase())) {
                            updatePhotoMeta(viewerPhoto.id, { tags: [...viewerPhoto.tags, next] });
                          }
                          setTagDraft("");
                        }}
                        className="flex items-end gap-1.5"
                      >
                        <TextField
                          label="Add tag"
                          variant="outlined"
                          size="sm"
                          value={tagDraft}
                          onValueChange={(value) => setTagDraft(String(value))}
                          className="flex-1"
                        />
                        <Button type="submit" size="xs" variant="tonal">
                          Add
                        </Button>
                      </form>
                    </div>

                    <Divider />

                    {/* Albums membership */}
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center justify-between">
                        <h4 className="text-title-small text-on-surface">Albums</h4>
                        <Button
                          size="xs"
                          variant="text"
                          onClick={() => {
                            setAlbumPickerIds([viewerPhoto.id]);
                            setInlineAlbumTitle("");
                          }}
                        >
                          Edit
                        </Button>
                      </div>
                      {viewerPhoto.albumIds.length === 0 ? (
                        <p className="text-body-small text-on-surface-variant">Not in any album yet.</p>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {viewerPhoto.albumIds.map((albumId) => {
                            const album = albums.find((entry) => entry.id === albumId);
                            if (!album) return null;
                            return (
                              <span
                                key={albumId}
                                className="inline-flex items-center gap-1 rounded-shape-small bg-secondary-container px-2.5 py-1 text-label-medium text-on-secondary-container"
                              >
                                {album.title}
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <p className="mt-auto pt-2 text-label-small text-on-surface-variant/80">
                      Shortcuts: ← → Step · Space Slideshow · +/- Zoom · R Rotate · F Favorite
                    </p>
                  </aside>
                )}
              </div>

              {/* Bottom zoom slider + filmstrip scrubber */}
              <div className="relative z-10 flex shrink-0 flex-col gap-2.5 border-t border-outline-variant/30 bg-surface-container-low/75 px-4 py-3 backdrop-blur-md">
                <div className="mx-auto flex w-full max-w-md items-center gap-2">
                  <Button
                    size="icon-xs"
                    variant="standard"
                    aria-label="Zoom out"
                    disabled={zoom <= 100}
                    onClick={() => setZoom((z) => Math.max(100, z - 25))}
                  >
                    <Icon name="zoomOut" className="size-4" />
                  </Button>
                  <Slider
                    min={100}
                    max={250}
                    step={25}
                    value={zoom}
                    onValueChange={(value) => {
                      setSlideshowPlaying(false);
                      setZoom(Array.isArray(value) ? value[0]! : value);
                    }}
                    thumbLabels={["Zoom level"]}
                    className="flex-1"
                  />
                  <Button
                    size="icon-xs"
                    variant="standard"
                    aria-label="Zoom in"
                    disabled={zoom >= 250}
                    onClick={() => {
                      setSlideshowPlaying(false);
                      setZoom((z) => Math.min(250, z + 25));
                    }}
                  >
                    <Icon name="zoomIn" className="size-4" />
                  </Button>
                  <span className="w-11 text-end text-label-small tabular-nums text-on-surface-variant">{zoom}%</span>
                  {(zoom > 100 || rotation !== 0) && (
                    <Button size="xs" variant="text" onClick={resetTransform}>
                      Reset
                    </Button>
                  )}
                </div>

                {/* Filmstrip */}
                <div
                  role="list"
                  aria-label="Photo filmstrip"
                  className="flex items-center justify-start gap-1.5 overflow-x-auto pb-0.5 sm:justify-center [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                >
                  {viewerPhotos.map((item) => {
                    const active = item.id === viewerPhoto.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-label={`Jump to ${item.title}`}
                        aria-current={active ? "true" : undefined}
                        onClick={() => openViewer(item.id, viewerPlaylistIds, false)}
                        className={cn(
                          "focus-ring relative size-11 shrink-0 cursor-pointer overflow-hidden rounded-shape-small transition-[opacity,transform,translate,scale,rotate,box-shadow] spring-spatial-fast",
                          active
                            ? "scale-105 opacity-100 shadow-[0_0_0_2px_var(--ex-color-primary)]"
                            : "opacity-55 hover:opacity-90",
                        )}
                      >
                        <PhotoArtwork photo={item} decorative />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Create album Dialog */}
      <Dialog open={newAlbumOpen} onOpenChange={setNewAlbumOpen}>
        <DialogContent>
          <DialogTitle>New album</DialogTitle>
          <DialogDescription>Create a collection to organize your favorite photos.</DialogDescription>
          <form onSubmit={handleCreateAlbumSubmit} className="flex flex-col gap-4">
            <TextField
              label="Album name"
              variant="outlined"
              value={newAlbumTitle}
              onValueChange={(value) => {
                setNewAlbumTitle(String(value));
                setNewAlbumError(null);
              }}
              invalid={Boolean(newAlbumError)}
              errorText={newAlbumError}
              autoFocus
            />
            <TextField
              label="Description (optional)"
              variant="outlined"
              value={newAlbumDesc}
              onValueChange={(value) => setNewAlbumDesc(String(value))}
            />
            <DialogActions>
              <DialogClose render={<Button type="button" variant="text" />}>Cancel</DialogClose>
              <Button type="submit" variant="filled">
                Create album
              </Button>
            </DialogActions>
          </form>
        </DialogContent>
      </Dialog>

      {/* Rename album Dialog */}
      <Dialog open={renameAlbumId !== null} onOpenChange={(open) => !open && setRenameAlbumId(null)}>
        <DialogContent>
          <DialogTitle>Rename album</DialogTitle>
          <DialogDescription>Choose a new name for this album.</DialogDescription>
          <form onSubmit={handleRenameAlbumSubmit} className="flex flex-col gap-4">
            <TextField
              label="Album name"
              variant="outlined"
              value={renameAlbumValue}
              onValueChange={(value) => {
                setRenameAlbumValue(String(value));
                setRenameAlbumError(null);
              }}
              invalid={Boolean(renameAlbumError)}
              errorText={renameAlbumError}
              autoFocus
            />
            <DialogActions>
              <DialogClose render={<Button type="button" variant="text" />}>Cancel</DialogClose>
              <Button type="submit" variant="filled">
                Save name
              </Button>
            </DialogActions>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add to album picker Dialog (with quick inline album creation) */}
      <Dialog open={albumPickerIds !== null} onOpenChange={(open) => !open && setAlbumPickerIds(null)}>
        <DialogContent>
          <DialogTitle>
            Add {albumPickerIds && albumPickerIds.length > 1 ? `${albumPickerIds.length} photos` : "photo"} to album
          </DialogTitle>
          <DialogDescription>Toggle album membership or create a new album below.</DialogDescription>
          {albumPickerIds && (
            <div className="flex flex-col gap-3">
              <div className="flex max-h-56 flex-col gap-1 overflow-y-auto">
                {albums.map((album) => {
                  const allIn = albumPickerIds.every((id) =>
                    photos.find((photo) => photo.id === id)?.albumIds.includes(album.id),
                  );
                  return (
                    <label
                      key={album.id}
                      className="state-layer flex cursor-pointer items-center justify-between gap-2 rounded-shape-medium pe-3 text-body-medium text-on-surface"
                    >
                      <span className="flex min-w-0 items-center gap-1">
                        <Checkbox
                          aria-label={`Include in ${album.title}`}
                          checked={allIn}
                          onCheckedChange={(checked) => assignToAlbum(albumPickerIds, album.id, checked ? "add" : "remove")}
                        />
                        <span className="truncate text-title-small">{album.title}</span>
                      </span>
                      <span className="text-label-medium tabular-nums text-on-surface-variant">
                        {activePhotos.filter((p) => p.albumIds.includes(album.id)).length}
                      </span>
                    </label>
                  );
                })}
              </div>

              <Divider />

              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  const created = createAlbum(inlineAlbumTitle);
                  if (!created) return;
                  assignToAlbum(albumPickerIds, created.id, "add");
                  setInlineAlbumTitle("");
                }}
                className="flex items-end gap-2"
              >
                <TextField
                  label="Or create a new album"
                  variant="outlined"
                  size="sm"
                  value={inlineAlbumTitle}
                  onValueChange={(value) => {
                    setInlineAlbumTitle(String(value));
                    setNewAlbumError(null);
                  }}
                  invalid={Boolean(newAlbumError)}
                  errorText={newAlbumError}
                  className="flex-1"
                />
                <Button type="submit" size="sm" variant="tonal">
                  Create & add
                </Button>
              </form>
            </div>
          )}
          <DialogActions>
            <DialogClose render={<Button type="button" variant="filled" />}>Done</DialogClose>
          </DialogActions>
        </DialogContent>
      </Dialog>

      {/* Permanent delete confirmation AlertDialog */}
      <AlertDialog open={deleteIds !== null} onOpenChange={(open) => !open && setDeleteIds(null)}>
        <AlertDialogContent>
          <AlertDialogIcon>
            <Icon name="trash" />
          </AlertDialogIcon>
          <AlertDialogTitle>
            Delete {deleteIds && deleteIds.length > 1 ? `${deleteIds.length} photos` : "photo"} permanently?
          </AlertDialogTitle>
          <AlertDialogDescription>
            This cannot be undone. Permanently deleted photos cannot be recovered from Archive.
          </AlertDialogDescription>
          <AlertDialogActions>
            <AlertDialogClose render={<Button variant="text" />}>Cancel</AlertDialogClose>
            <Button variant="filled" className="bg-error text-on-error" onClick={() => void confirmDeletePermanently()}>
              Delete permanently
            </Button>
          </AlertDialogActions>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
