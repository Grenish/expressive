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
import { Avatar, AvatarGroup } from "@/registry/components/avatar";
import { Breadcrumb, BreadcrumbItem } from "@/registry/components/breadcrumb";
import { Button } from "@/registry/components/button";
import { ConnectedButton, ConnectedButtonGroup } from "@/registry/components/button-group";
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
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from "@/registry/components/menu";
import { NavigationBar, NavigationBarItem } from "@/registry/components/navigation-bar";
import { NavigationRail, NavigationRailItem } from "@/registry/components/navigation-rail";
import { LinearProgress } from "@/registry/components/progress";
import { Shape } from "@/registry/components/shape";
import {
  SideSheet,
  SideSheetActions,
  SideSheetBody,
  SideSheetClose,
  SideSheetContent,
  SideSheetDescription,
  SideSheetHeader,
  SideSheetTitle,
} from "@/registry/components/side-sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  type SortDirection,
} from "@/registry/components/table";
import { TextField } from "@/registry/components/text-field";
import { Toolbar, ToolbarButton, ToolbarSeparator } from "@/registry/components/toolbar";
import type { MaterialShapeName } from "@/registry/tokens/material-shapes";
import { cn } from "@/registry/lib/utils";

/*
 * File manager block: an adaptive Material 3 Expressive workspace for browsing,
 * uploading, inspecting, and organizing files and nested folders.
 *
 * The shell follows Material 3 window size classes via container queries: a
 * bottom navigation bar on compact widths, a collapsed rail on medium widths,
 * and an expanded rail with an upload FAB and live storage meter on wide ones.
 *
 * Out of the box it runs on a deterministic sample filesystem so every action
 * (breadcrumb navigation, grid/list switching, search, type filters, sorting,
 * multi-selection with a floating contextual toolbar, drag-and-drop uploads,
 * folder creation, renaming, moving, starring, trash/restore, and inspection)
 * works immediately. Wire `onUpload`, `onCreateFolder`, `onRename`, `onMove`,
 * `onTrash`, `onRestore`, `onDelete`, `onDownload`, or `onToggleStar` to connect
 * your storage backend (S3, R2, Neon Object Storage, Supabase Storage, etc.).
 */

export type FileKind = "folder" | "image" | "document" | "design" | "audio" | "video" | "archive" | "code";
export type FileViewMode = "grid" | "list";
export type FileSection = "drive" | "starred" | "shared" | "recent" | "trash";
export type FileSortKey = "name" | "modified" | "size";
export type FileFilter = "all" | "folder" | "image" | "document" | "design" | "media";

export interface FileCollaborator {
  name: string;
  role?: "Owner" | "Editor" | "Viewer";
  avatarSrc?: string;
}

export interface FileManagerItem {
  id: string;
  name: string;
  kind: FileKind;
  /** Parent folder id, or `null` for the root of "My files". */
  parentId: string | null;
  /** File size in bytes (`0` for folders). */
  size: number;
  /** ISO date string (YYYY-MM-DD). */
  modifiedAt: string;
  owner: string;
  starred?: boolean;
  sharedWith?: FileCollaborator[];
  trashed?: boolean;
  /** Optional short summary shown in the inspector side sheet. */
  summary?: string;
}

export interface FileManagerBlockProps {
  brandName?: string;
  /** Replaces the default Material shape mark next to the brand name. */
  brandMark?: React.ReactNode;
  /** Seed the workspace with your own files and folders. */
  initialItems?: FileManagerItem[];
  defaultView?: FileViewMode;
  defaultSection?: FileSection;
  /** Storage capacity in bytes (defaults to 50 GB). */
  storageQuotaBytes?: number;
  /**
   * Persist uploaded files to your backend. Throw or reject an Error to show an
   * inline upload error with a Retry button.
   */
  onUpload?: (files: File[], parentId: string | null) => void | Promise<void>;
  onCreateFolder?: (folder: FileManagerItem) => void | Promise<void>;
  onRename?: (item: FileManagerItem, nextName: string) => void | Promise<void>;
  onMove?: (ids: string[], targetFolderId: string | null) => void | Promise<void>;
  onTrash?: (ids: string[]) => void | Promise<void>;
  onRestore?: (ids: string[]) => void | Promise<void>;
  onDelete?: (ids: string[]) => void | Promise<void>;
  onDownload?: (items: FileManagerItem[]) => void;
  onToggleStar?: (ids: string[], starred: boolean) => void;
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
  drive: <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" />,
  star: <path d="m12 3.5 2.7 5.5 6 .9-4.3 4.2 1 6-5.4-2.8L6.6 20l1-6-4.3-4.2 6-.9L12 3.5Z" />,
  starFilled: (
    <path
      d="m12 3.5 2.7 5.5 6 .9-4.3 4.2 1 6-5.4-2.8L6.6 20l1-6-4.3-4.2 6-.9L12 3.5Z"
      fill="currentColor"
    />
  ),
  shared: (
    <>
      <circle cx="9" cy="8.5" r="3" />
      <path d="M3 19.5a6 6 0 0 1 12 0M16.5 6a2.8 2.8 0 0 1 0 5.4M19 15.5a5 5 0 0 1 2.5 4" />
    </>
  ),
  recent: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  trash: <path d="M4 7h16M9 7V4.8A.8.8 0 0 1 9.8 4h4.4a.8.8 0 0 1 .8.8V7M6.5 7l1 12.2a1.5 1.5 0 0 0 1.5 1.3h6a1.5 1.5 0 0 0 1.5-1.3l1-12.2M10 11.5v5M14 11.5v5" />,
  upload: <path d="M12 16V5m0 0-4 4m4-4 4 4M4 17v1.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V17" />,
  download: <path d="M12 4v11m0 0 4-4m-4 4-4-4M4 17v1.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V17" />,
  folderPlus: <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7ZM12 11v5M9.5 13.5h5" />,
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m20 20-4.2-4.2" />
    </>
  ),
  grid: (
    <>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
    </>
  ),
  list: <path d="M4 6h16M4 12h16M4 18h16" />,
  sort: <path d="M4 7h11M4 12h8M4 17h5M17 7v10m0 0-3-3m3 3 3-3" />,
  more: (
    <>
      <circle cx="12" cy="5.5" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="12" cy="18.5" r="1.2" fill="currentColor" stroke="none" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 16v-4.5M12 8.2h.01" />
    </>
  ),
  rename: <path d="M4 20h4l10.5-10.5a2 2 0 0 0-4-4L4 16v4ZM13.5 6.5l4 4" />,
  move: <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7ZM11 13h5m0 0-2-2m2 2-2 2" />,
  restore: <path d="M4 12a8 8 0 1 0 2.3-5.6L4 8.7M4 4v4.7h4.7" />,
  close: <path d="M18 6 6 18M6 6l12 12" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  alert: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v4.5M12 16h.01" />
    </>
  ),
  image: (
    <>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
      <circle cx="9" cy="9.5" r="1.5" />
      <path d="m20.5 15.5-4.5-4.5-6.5 6.5" />
    </>
  ),
  document: <path d="M7 3.5h7l4.5 4.5v12.5a1.5 1.5 0 0 1-1.5 1.5H7a1.5 1.5 0 0 1-1.5-1.5V5A1.5 1.5 0 0 1 7 3.5ZM14 3.5V8h4.5M9 12.5h6M9 16h4" />,
  design: (
    <>
      <path d="M12 3.5 20 12l-8 8.5L4 12l8-8.5Z" />
      <circle cx="12" cy="12" r="2.2" />
    </>
  ),
  audio: <path d="M9 17.5a2.5 2.5 0 1 1-2.5-2.5c.8 0 1.5.3 2 .8V6.5l9-2v10a2.5 2.5 0 1 1-2-2.4V8.5l-6.5 1.4" />,
  video: (
    <>
      <rect x="3.5" y="5.5" width="17" height="13" rx="2.5" />
      <path d="m10 9.5 5 2.5-5 2.5v-5Z" fill="currentColor" stroke="none" />
    </>
  ),
  archive: <path d="M4 5.5h16v3.5H4V5.5ZM5.5 9h13v10a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 19V9ZM10 13h4" />,
  code: <path d="m8.5 8-4 4 4 4M15.5 8l4 4-4 4M13.5 5.5l-3 13" />,
} satisfies Record<string, React.ReactNode>;

type IconName = keyof typeof iconPaths;

function Icon({ name, className }: { name: IconName; className?: string }) {
  return <Svg className={className}>{iconPaths[name]}</Svg>;
}

// ---------------------------------------------------------------------------
// File-kind styling (strictly semantic Material 3 roles + Expressive shapes)

interface KindVisual {
  label: string;
  shape: MaterialShapeName;
  icon: IconName;
  /** Tonal badge and thumbnail artwork surfaces. */
  container: string;
  stage: string;
  accent: string;
}

const kindVisuals: Record<FileKind, KindVisual> = {
  folder: {
    label: "Folder",
    shape: "clam-shell",
    icon: "drive",
    container: "bg-primary-container text-on-primary-container",
    stage: "bg-primary-container/50 text-on-primary-container",
    accent: "text-primary/25",
  },
  image: {
    label: "Image",
    shape: "arch",
    icon: "image",
    container: "bg-tertiary-container text-on-tertiary-container",
    stage: "bg-tertiary-container/55 text-on-tertiary-container",
    accent: "text-tertiary/25",
  },
  document: {
    label: "Document",
    shape: "square",
    icon: "document",
    container: "bg-primary-container text-on-primary-container",
    stage: "bg-primary-container/45 text-on-primary-container",
    accent: "text-primary/22",
  },
  design: {
    label: "Design",
    shape: "flower",
    icon: "design",
    container: "bg-secondary-container text-on-secondary-container",
    stage: "bg-secondary-container/60 text-on-secondary-container",
    accent: "text-secondary/28",
  },
  audio: {
    label: "Audio",
    shape: "cookie-9",
    icon: "audio",
    container: "bg-tertiary-container text-on-tertiary-container",
    stage: "bg-tertiary-container/45 text-on-tertiary-container",
    accent: "text-tertiary/25",
  },
  video: {
    label: "Video",
    shape: "gem",
    icon: "video",
    container: "bg-secondary-container text-on-secondary-container",
    stage: "bg-secondary-container/55 text-on-secondary-container",
    accent: "text-secondary/25",
  },
  archive: {
    label: "Archive",
    shape: "pentagon",
    icon: "archive",
    container: "bg-surface-container-highest text-on-surface",
    stage: "bg-surface-container-high text-on-surface",
    accent: "text-outline/25",
  },
  code: {
    label: "Code",
    shape: "diamond",
    icon: "code",
    container: "bg-surface-container-highest text-on-surface",
    stage: "bg-surface-container-high text-on-surface",
    accent: "text-primary/20",
  },
};

const filterChips: Array<{ id: FileFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "folder", label: "Folders" },
  { id: "image", label: "Images" },
  { id: "document", label: "Documents" },
  { id: "design", label: "Design" },
  { id: "media", label: "Media" },
];

const sectionsMeta: Array<{ id: FileSection; label: string; icon: IconName }> = [
  { id: "drive", label: "My files", icon: "drive" },
  { id: "starred", label: "Starred", icon: "star" },
  { id: "shared", label: "Shared", icon: "shared" },
  { id: "recent", label: "Recent", icon: "recent" },
  { id: "trash", label: "Trash", icon: "trash" },
];

// ---------------------------------------------------------------------------
// Deterministic sample filesystem (3 levels deep for breadcrumbs)

const MB = 1_000_000;
const GB = 1_000_000_000;
const DEFAULT_QUOTA = 50 * GB;

const defaultItems: FileManagerItem[] = [
  // Root folders
  {
    id: "fld-design",
    name: "Design System",
    kind: "folder",
    parentId: null,
    size: 0,
    modifiedAt: "2026-12-12",
    owner: "Mira Chen",
    starred: true,
    sharedWith: [
      { name: "Mira Chen", role: "Owner" },
      { name: "Devon Brooks", role: "Editor" },
      { name: "Priya Nair", role: "Editor" },
    ],
    summary: "Material 3 Expressive tokens, component specs, and motion prototypes.",
  },
  {
    id: "fld-brand",
    name: "Brand Assets",
    kind: "folder",
    parentId: null,
    size: 0,
    modifiedAt: "2026-12-10",
    owner: "Devon Brooks",
    sharedWith: [
      { name: "Devon Brooks", role: "Owner" },
      { name: "Sora Takahashi", role: "Viewer" },
    ],
    summary: "Approved logos, launch soundtracks, press kits, and presentation decks.",
  },
  {
    id: "fld-eng",
    name: "Engineering",
    kind: "folder",
    parentId: null,
    size: 0,
    modifiedAt: "2026-12-11",
    owner: "Priya Nair",
    summary: "Architecture notes, CLI roadmap specs, and motion adapter drafts.",
  },
  // Nested folder inside Design System
  {
    id: "fld-tokens",
    name: "Expressive Tokens",
    kind: "folder",
    parentId: "fld-design",
    size: 0,
    modifiedAt: "2026-12-12",
    owner: "Mira Chen",
    starred: true,
    sharedWith: [
      { name: "Mira Chen", role: "Owner" },
      { name: "Priya Nair", role: "Editor" },
    ],
    summary: "HCT seed schemes, corner scales, and spring curve JSON exports.",
  },
  // Root files
  {
    id: "file-launch-plan",
    name: "Q4 Launch Plan.pdf",
    kind: "document",
    parentId: null,
    size: 4.6 * MB,
    modifiedAt: "2026-12-12",
    owner: "Mira Chen",
    starred: true,
    sharedWith: [
      { name: "Mira Chen", role: "Owner" },
      { name: "Devon Brooks", role: "Editor" },
      { name: "Sora Takahashi", role: "Viewer" },
    ],
    summary: "Milestone schedule, launch blog outline, and release sign-off checklist.",
  },
  {
    id: "file-hero-cover",
    name: "Expressive Hero Cover.png",
    kind: "image",
    parentId: null,
    size: 18.4 * MB,
    modifiedAt: "2026-12-11",
    owner: "Devon Brooks",
    starred: true,
    summary: "High-resolution 3200x2000 artwork for the landing page and Open Graph cards.",
  },
  {
    id: "file-token-arch",
    name: "Token Architecture.md",
    kind: "code",
    parentId: null,
    size: 148_000,
    modifiedAt: "2026-12-09",
    owner: "Priya Nair",
    sharedWith: [
      { name: "Priya Nair", role: "Owner" },
      { name: "Mira Chen", role: "Editor" },
    ],
    summary: "Mapping --ex-* CSS custom properties to Tailwind v4 theme utilities.",
  },
  {
    id: "file-metrics",
    name: "Adoption Metrics.csv",
    kind: "document",
    parentId: null,
    size: 820_000,
    modifiedAt: "2026-12-08",
    owner: "Sora Takahashi",
    summary: "Weekly CLI installs, component copies, and docs search trends.",
  },
  // Inside Design System
  {
    id: "file-component-audit",
    name: "Accessibility Audit.pdf",
    kind: "document",
    parentId: "fld-design",
    size: 6.2 * MB,
    modifiedAt: "2026-12-11",
    owner: "Mira Chen",
    sharedWith: [
      { name: "Mira Chen", role: "Owner" },
      { name: "Priya Nair", role: "Editor" },
    ],
    summary: "Keyboard navigation, axe checks, and contrast ratios across 72 components.",
  },
  {
    id: "file-morph-reel",
    name: "Shape Morph Reel.mp4",
    kind: "video",
    parentId: "fld-design",
    size: 142 * MB,
    modifiedAt: "2026-12-10",
    owner: "Devon Brooks",
    starred: true,
    summary: "60fps capture of the 35 Material shapes morphing on expressive and fluid springs.",
  },
  {
    id: "file-banner",
    name: "Component Grid Banner.png",
    kind: "image",
    parentId: "fld-design",
    size: 11.2 * MB,
    modifiedAt: "2026-12-07",
    owner: "Devon Brooks",
    summary: "Light and dark comparison sheet across six HCT seed colors.",
  },
  // Inside Design System / Expressive Tokens (3rd level)
  {
    id: "file-color-roles",
    name: "color-roles.json",
    kind: "code",
    parentId: "fld-tokens",
    size: 64_000,
    modifiedAt: "2026-12-12",
    owner: "Mira Chen",
    summary: "W3C DTCG export of all 49 semantic light and dark color roles.",
  },
  {
    id: "file-springs",
    name: "Spring Curves.fig",
    kind: "design",
    parentId: "fld-tokens",
    size: 28.5 * MB,
    modifiedAt: "2026-12-11",
    owner: "Mira Chen",
    starred: true,
    summary: "Spatial and effects spring curves for expressive, standard, and fluid schemes.",
  },
  // Inside Brand Assets
  {
    id: "file-press-kit",
    name: "Expressive Press Kit.zip",
    kind: "archive",
    parentId: "fld-brand",
    size: 310 * MB,
    modifiedAt: "2026-12-09",
    owner: "Devon Brooks",
    sharedWith: [
      { name: "Devon Brooks", role: "Owner" },
      { name: "Sora Takahashi", role: "Viewer" },
    ],
    summary: "Logos, device mockups, typography specimens, and brand guidelines.",
  },
  {
    id: "file-soundtrack",
    name: "Calculated Motion.wav",
    kind: "audio",
    parentId: "fld-brand",
    size: 46.8 * MB,
    modifiedAt: "2026-12-06",
    owner: "Sora Takahashi",
    summary: "Mastered stereo audio track for the launch teaser video.",
  },
  {
    id: "file-wordmark",
    name: "Wordmark Lockups.fig",
    kind: "design",
    parentId: "fld-brand",
    size: 14.3 * MB,
    modifiedAt: "2026-12-05",
    owner: "Devon Brooks",
    summary: "Horizontal and stacked logotypes with clearspace rules.",
  },
  // Inside Engineering
  {
    id: "file-cli-roadmap",
    name: "cli-roadmap.md",
    kind: "code",
    parentId: "fld-eng",
    size: 38_000,
    modifiedAt: "2026-12-12",
    owner: "Priya Nair",
    summary: "Phased specifications for init, theme studio, doctor, and MCP commands.",
  },
  {
    id: "file-adapter",
    name: "motion-adapter.ts",
    kind: "code",
    parentId: "fld-eng",
    size: 19_400,
    modifiedAt: "2026-12-10",
    owner: "Priya Nair",
    summary: "Shared contract implemented by the CSS, Motion, and GSAP engines.",
  },
  // Pre-populated trash items so Trash view can be tested right away
  {
    id: "file-old-wireframes",
    name: "Old Wireframes v1.fig",
    kind: "design",
    parentId: null,
    size: 19.2 * MB,
    modifiedAt: "2026-11-28",
    owner: "Mira Chen",
    trashed: true,
    summary: "Superseded exploration before moving to container-query app shells.",
  },
  {
    id: "file-draft-copy",
    name: "Release Draft.md",
    kind: "document",
    parentId: null,
    size: 24_000,
    modifiedAt: "2026-11-25",
    owner: "Sora Takahashi",
    trashed: true,
    summary: "Early announcement notes.",
  },
];

// ---------------------------------------------------------------------------
// Helpers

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

function formatBytes(bytes: number) {
  if (bytes <= 0) return "—";
  if (bytes < 1_000) return `${bytes} B`;
  if (bytes < 1_000_000) return `${(bytes / 1_000).toFixed(bytes < 10_000 ? 1 : 0)} KB`;
  if (bytes < 1_000_000_000) return `${(bytes / 1_000_000).toFixed(bytes < 10_000_000 ? 1 : 0)} MB`;
  return `${(bytes / 1_000_000_000).toFixed(1)} GB`;
}

function fileExtension(name: string, kind: FileKind) {
  if (kind === "folder") return "DIR";
  const dot = name.lastIndexOf(".");
  if (dot <= 0 || dot === name.length - 1) return kind.slice(0, 4).toUpperCase();
  return name.slice(dot + 1, dot + 5).toUpperCase();
}

function inferKind(file: File): FileKind {
  const mime = file.type.toLowerCase();
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (mime.startsWith("image/") || ["png", "jpg", "jpeg", "webp", "gif", "svg", "avif"].includes(ext)) return "image";
  if (mime.startsWith("video/") || ["mp4", "mov", "webm", "mkv"].includes(ext)) return "video";
  if (mime.startsWith("audio/") || ["mp3", "wav", "ogg", "flac", "m4a"].includes(ext)) return "audio";
  if (["fig", "sketch", "xd", "ai", "psd"].includes(ext)) return "design";
  if (["zip", "tar", "gz", "7z", "rar"].includes(ext)) return "archive";
  if (["ts", "tsx", "js", "jsx", "json", "md", "css", "html", "py", "rs"].includes(ext)) return "code";
  return "document";
}

function matchesFilter(item: FileManagerItem, filter: FileFilter) {
  if (filter === "all") return true;
  if (filter === "media") return item.kind === "audio" || item.kind === "video";
  return item.kind === filter;
}

/** True when `candidateId` is `folderId` or nested anywhere inside it. */
function isDescendantOrSelf(items: FileManagerItem[], folderId: string, candidateId: string | null): boolean {
  let cursor = candidateId;
  const seen = new Set<string>();
  while (cursor !== null) {
    if (cursor === folderId) return true;
    if (seen.has(cursor)) break;
    seen.add(cursor);
    cursor = items.find((item) => item.id === cursor)?.parentId ?? null;
  }
  return false;
}

function folderTrail(items: FileManagerItem[], folderId: string | null): FileManagerItem[] {
  const trail: FileManagerItem[] = [];
  let cursor = folderId;
  const seen = new Set<string>();
  while (cursor !== null && !seen.has(cursor)) {
    seen.add(cursor);
    const found = items.find((item) => item.id === cursor && item.kind === "folder");
    if (!found) break;
    trail.unshift(found);
    cursor = found.parentId;
  }
  return trail;
}

function pathLabel(items: FileManagerItem[], parentId: string | null) {
  const trail = folderTrail(items, parentId);
  return ["My files", ...trail.map((folder) => folder.name)].join(" / ");
}

// ---------------------------------------------------------------------------
// Upload job state

interface UploadJob {
  id: string;
  file: File;
  parentId: string | null;
  progress: number;
  status: "uploading" | "done" | "error";
  error?: string;
}

interface StatusBanner {
  message: string;
  undo?: () => void;
}

function BrandMark() {
  return (
    <span className="relative grid size-8 shrink-0 place-items-center text-primary">
      <Shape name="clam-shell" className="size-8" />
      <span className="absolute size-2 rounded-shape-full bg-on-primary" />
    </span>
  );
}

// ---------------------------------------------------------------------------
// Main block

export function FileManagerBlock({
  brandName = "Workspace",
  brandMark,
  initialItems,
  defaultView = "grid",
  defaultSection = "drive",
  storageQuotaBytes = DEFAULT_QUOTA,
  onUpload,
  onCreateFolder,
  onRename,
  onMove,
  onTrash,
  onRestore,
  onDelete,
  onDownload,
  onToggleStar,
  className,
}: FileManagerBlockProps) {
  const rootRef = React.useRef<HTMLDivElement>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const nextId = React.useRef(1);
  const [width, setWidth] = React.useState<number | null>(null);
  const [railChoice, setRailChoice] = React.useState<boolean | null>(null);

  const [items, setItems] = React.useState<FileManagerItem[]>(() => initialItems ?? defaultItems);
  const [section, setSection] = React.useState<FileSection>(defaultSection);
  const [currentFolderId, setCurrentFolderId] = React.useState<string | null>(null);
  const [view, setView] = React.useState<FileViewMode>(defaultView);
  const [query, setQuery] = React.useState("");
  const [filter, setFilter] = React.useState<FileFilter>("all");
  const [sortKey, setSortKey] = React.useState<FileSortKey>("name");
  const [sortDir, setSortDir] = React.useState<"ascending" | "descending">("ascending");
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(() => new Set());
  const [inspectedId, setInspectedId] = React.useState<string | null>(null);

  // Drag & upload state
  const [draggingOver, setDraggingOver] = React.useState(false);
  const dragDepth = React.useRef(0);
  const [uploads, setUploads] = React.useState<UploadJob[]>([]);
  const [banner, setBanner] = React.useState<StatusBanner | null>(null);

  // Dialog states
  const [newFolderOpen, setNewFolderOpen] = React.useState(false);
  const [newFolderName, setNewFolderName] = React.useState("");
  const [newFolderError, setNewFolderError] = React.useState<string | null>(null);

  const [renameTargetId, setRenameTargetId] = React.useState<string | null>(null);
  const [renameValue, setRenameValue] = React.useState("");
  const [renameError, setRenameError] = React.useState<string | null>(null);

  const [moveIds, setMoveIds] = React.useState<string[] | null>(null);
  const [moveDestinationId, setMoveDestinationId] = React.useState<string | null>(null);

  const [deleteIds, setDeleteIds] = React.useState<string[] | null>(null);

  // Track block width so the navigation rail expands automatically on wide shells.
  React.useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const measure = () => setWidth(el.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const wide = (width ?? 1280) >= 1100;
  const railExpanded = railChoice ?? wide;
  React.useEffect(() => setRailChoice(null), [wide]);

  // Derived breadcrumbs & counts
  const breadcrumbs = React.useMemo(
    () => (section === "drive" ? folderTrail(items, currentFolderId) : []),
    [items, section, currentFolderId],
  );
  const currentFolder = breadcrumbs.at(-1) ?? null;

  const trashCount = React.useMemo(() => items.filter((item) => item.trashed).length, [items]);

  const childCountByFolder = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of items) {
      if (!item.trashed && item.parentId) {
        counts.set(item.parentId, (counts.get(item.parentId) ?? 0) + 1);
      }
    }
    return counts;
  }, [items]);

  // Storage calculation (sample baseline plus active files so uploads/deletes move the meter).
  const usedBytes = React.useMemo(() => {
    const itemBytes = items.reduce((total, item) => total + (item.kind === "folder" ? 0 : item.size), 0);
    return Math.min(storageQuotaBytes, itemBytes + 14.2 * GB);
  }, [items, storageQuotaBytes]);
  const storagePercent = Math.round((usedBytes / storageQuotaBytes) * 100);

  // Filtered and sorted items for the active section & folder
  const visibleItems = React.useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const list = items.filter((item) => {
      if (section === "trash") {
        if (!item.trashed) return false;
      } else {
        if (item.trashed) return false;
        if (section === "starred" && !item.starred) return false;
        if (section === "shared" && (!item.sharedWith || item.sharedWith.length === 0)) return false;
        if (section === "drive" && !normalizedQuery && item.parentId !== currentFolderId) return false;
      }
      if (!matchesFilter(item, filter)) return false;
      if (normalizedQuery && !item.name.toLowerCase().includes(normalizedQuery)) return false;
      return true;
    });

    const direction = sortDir === "ascending" ? 1 : -1;
    return [...list].sort((a, b) => {
      // Keep folders ahead of files in drive browsing unless sorting explicitly by size/date
      if (sortKey === "name" && a.kind !== b.kind && (a.kind === "folder" || b.kind === "folder")) {
        return a.kind === "folder" ? -1 : 1;
      }
      if (sortKey === "size") return (a.size - b.size) * direction || a.name.localeCompare(b.name);
      if (sortKey === "modified") return a.modifiedAt.localeCompare(b.modifiedAt) * direction || a.name.localeCompare(b.name);
      return a.name.localeCompare(b.name) * direction;
    });
  }, [items, section, currentFolderId, query, filter, sortKey, sortDir]);

  const visibleFolders = React.useMemo(() => visibleItems.filter((item) => item.kind === "folder"), [visibleItems]);
  const visibleFiles = React.useMemo(() => visibleItems.filter((item) => item.kind !== "folder"), [visibleItems]);

  const selectedItems = React.useMemo(
    () => items.filter((item) => selectedIds.has(item.id)),
    [items, selectedIds],
  );
  const inspectedItem = React.useMemo(
    () => (inspectedId ? items.find((item) => item.id === inspectedId) ?? null : null),
    [items, inspectedId],
  );
  const renameTarget = React.useMemo(
    () => (renameTargetId ? items.find((item) => item.id === renameTargetId) ?? null : null),
    [items, renameTargetId],
  );

  // Selection helpers
  const visibleSelectedCount = visibleItems.filter((item) => selectedIds.has(item.id)).length;
  const allVisibleSelected = visibleItems.length > 0 && visibleSelectedCount === visibleItems.length;
  const someVisibleSelected = visibleSelectedCount > 0 && !allVisibleSelected;

  const toggleSelect = (id: string, checked?: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      const shouldSelect = checked ?? !next.has(id);
      if (shouldSelect) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(visibleItems.map((item) => item.id)));
    }
  };

  const clearSelection = () => setSelectedIds(new Set());

  // Escape clears active multi-selection when no modal/sheet is open.
  React.useEffect(() => {
    if (selectedIds.size === 0 || newFolderOpen || renameTargetId || moveIds || deleteIds || inspectedId) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelectedIds(new Set());
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedIds.size, newFolderOpen, renameTargetId, moveIds, deleteIds, inspectedId]);

  // Navigation actions
  const switchSection = (nextSection: FileSection) => {
    setSection(nextSection);
    setSelectedIds(new Set());
    setQuery("");
    setFilter("all");
    if (nextSection === "recent") {
      setSortKey("modified");
      setSortDir("descending");
    } else if (sortKey === "modified" && section === "recent") {
      setSortKey("name");
      setSortDir("ascending");
    }
  };

  const openFolder = (folderId: string | null) => {
    setSection("drive");
    setCurrentFolderId(folderId);
    setSelectedIds(new Set());
    setQuery("");
  };

  const toggleSortColumn = (key: FileSortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === "ascending" ? "descending" : "ascending"));
    } else {
      setSortKey(key);
      setSortDir(key === "name" ? "ascending" : "descending");
    }
  };

  const columnSort = (key: FileSortKey): SortDirection => (sortKey === key ? sortDir : "none");

  // Upload workflow (supports real files, drag-and-drop, and error/retry when `onUpload` rejects)
  const runUpload = async (jobs: UploadJob[]) => {
    if (jobs.length === 0) return;
    const files = jobs.map((job) => job.file);
    const parentId = jobs[0]!.parentId;
    try {
      await onUpload?.(files, parentId);
      const today = "2026-12-13";
      const created: FileManagerItem[] = jobs.map((job) => ({
        id: `upload-${nextId.current++}`,
        name: job.file.name,
        kind: inferKind(job.file),
        parentId: job.parentId,
        size: job.file.size || 240_000,
        modifiedAt: today,
        owner: "You",
        summary: `Uploaded to ${pathLabel(items, job.parentId)}.`,
      }));
      setItems((prev) => [...created, ...prev]);
      const jobIds = new Set(jobs.map((job) => job.id));
      setUploads((prev) =>
        prev.map((entry) => (jobIds.has(entry.id) ? { ...entry, progress: 100, status: "done", error: undefined } : entry)),
      );
      setBanner({
        message:
          created.length === 1
            ? `Uploaded "${created[0]!.name}"`
            : `Uploaded ${created.length} files`,
      });
    } catch (error) {
      const message = error instanceof Error && error.message ? error.message : "Upload failed. Check your connection and retry.";
      const jobIds = new Set(jobs.map((job) => job.id));
      setUploads((prev) =>
        prev.map((entry) => (jobIds.has(entry.id) ? { ...entry, progress: 0, status: "error", error: message } : entry)),
      );
    }
  };

  const handleFilesSelected = (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;
    const targetParent = section === "drive" ? currentFolderId : null;
    if (section !== "drive") {
      setSection("drive");
      setCurrentFolderId(null);
    }
    const jobs: UploadJob[] = files.map((file) => ({
      id: `job-${nextId.current++}`,
      file,
      parentId: targetParent,
      progress: 45,
      status: "uploading",
    }));
    setUploads((prev) => [...jobs, ...prev].slice(0, 6));
    void runUpload(jobs);
  };

  const retryUpload = (jobId: string) => {
    const job = uploads.find((entry) => entry.id === jobId);
    if (!job) return;
    const retried: UploadJob = { ...job, status: "uploading", progress: 45, error: undefined };
    setUploads((prev) => prev.map((entry) => (entry.id === jobId ? retried : entry)));
    void runUpload([retried]);
  };

  // Item mutations
  const createFolder = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = newFolderName.trim();
    if (!trimmed) {
      setNewFolderError("Enter a folder name.");
      return;
    }
    const targetParent = section === "drive" ? currentFolderId : null;
    const duplicate = items.some(
      (item) => !item.trashed && item.parentId === targetParent && item.name.toLowerCase() === trimmed.toLowerCase(),
    );
    if (duplicate) {
      setNewFolderError(`A folder or file named "${trimmed}" already exists here.`);
      return;
    }
    const folder: FileManagerItem = {
      id: `fld-${nextId.current++}`,
      name: trimmed,
      kind: "folder",
      parentId: targetParent,
      size: 0,
      modifiedAt: "2026-12-13",
      owner: "You",
      summary: "Created in workspace.",
    };
    await onCreateFolder?.(folder);
    setItems((prev) => [folder, ...prev]);
    setNewFolderOpen(false);
    setNewFolderName("");
    setNewFolderError(null);
    if (section !== "drive") setSection("drive");
    setBanner({ message: `Created folder "${trimmed}"` });
  };

  const openRenameDialog = (item: FileManagerItem) => {
    setRenameTargetId(item.id);
    setRenameValue(item.name);
    setRenameError(null);
  };

  const submitRename = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!renameTarget) return;
    const trimmed = renameValue.trim();
    if (!trimmed) {
      setRenameError("Enter a name.");
      return;
    }
    const duplicate = items.some(
      (item) =>
        item.id !== renameTarget.id &&
        !item.trashed &&
        item.parentId === renameTarget.parentId &&
        item.name.toLowerCase() === trimmed.toLowerCase(),
    );
    if (duplicate) {
      setRenameError(`"${trimmed}" already exists in this folder.`);
      return;
    }
    await onRename?.(renameTarget, trimmed);
    setItems((prev) => prev.map((item) => (item.id === renameTarget.id ? { ...item, name: trimmed } : item)));
    setRenameTargetId(null);
    setBanner({ message: `Renamed to "${trimmed}"` });
  };

  const toggleStarItems = (ids: string[], force?: boolean) => {
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    const allStarred = items.filter((item) => idSet.has(item.id)).every((item) => item.starred);
    const nextStarred = force ?? !allStarred;
    setItems((prev) => prev.map((item) => (idSet.has(item.id) ? { ...item, starred: nextStarred } : item)));
    onToggleStar?.(ids, nextStarred);
    setBanner({
      message:
        ids.length === 1
          ? nextStarred
            ? "Added to Starred"
            : "Removed from Starred"
          : nextStarred
            ? `Starred ${ids.length} items`
            : `Removed ${ids.length} items from Starred`,
    });
  };

  const trashItems = async (ids: string[]) => {
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    await onTrash?.(ids);
    setItems((prev) => prev.map((item) => (idSet.has(item.id) ? { ...item, trashed: true } : item)));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const id of ids) next.delete(id);
      return next;
    });
    if (inspectedId && idSet.has(inspectedId)) setInspectedId(null);
    if (currentFolderId && idSet.has(currentFolderId)) setCurrentFolderId(null);
    setBanner({
      message: ids.length === 1 ? "Moved 1 item to Trash" : `Moved ${ids.length} items to Trash`,
      undo: () => {
        void restoreItems(ids);
      },
    });
  };

  const restoreItems = async (ids: string[]) => {
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    await onRestore?.(ids);
    setItems((prev) => prev.map((item) => (idSet.has(item.id) ? { ...item, trashed: false } : item)));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const id of ids) next.delete(id);
      return next;
    });
    setBanner({
      message: ids.length === 1 ? "Restored 1 item" : `Restored ${ids.length} items`,
    });
  };

  const confirmDeletePermanently = async () => {
    if (!deleteIds || deleteIds.length === 0) return;
    const idsToDelete = deleteIds;
    const idSet = new Set(idsToDelete);
    await onDelete?.(idsToDelete);
    setItems((prev) => prev.filter((item) => !idSet.has(item.id)));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const id of idsToDelete) next.delete(id);
      return next;
    });
    if (inspectedId && idSet.has(inspectedId)) setInspectedId(null);
    setDeleteIds(null);
    setBanner({
      message:
        idsToDelete.length === 1
          ? "Deleted 1 item permanently"
          : `Deleted ${idsToDelete.length} items permanently`,
    });
  };

  const openMoveDialog = (ids: string[]) => {
    setMoveIds(ids);
    setMoveDestinationId(currentFolderId);
  };

  const submitMove = async () => {
    if (!moveIds || moveIds.length === 0) return;
    const idSet = new Set(moveIds);
    await onMove?.(moveIds, moveDestinationId);
    setItems((prev) => prev.map((item) => (idSet.has(item.id) ? { ...item, parentId: moveDestinationId } : item)));
    setSelectedIds(new Set());
    const destinationName =
      moveDestinationId === null ? "My files" : items.find((item) => item.id === moveDestinationId)?.name ?? "folder";
    setBanner({
      message: `Moved ${moveIds.length} ${moveIds.length === 1 ? "item" : "items"} to ${destinationName}`,
    });
    setMoveIds(null);
  };

  const downloadItems = (targets: FileManagerItem[]) => {
    if (targets.length === 0) return;
    onDownload?.(targets);
    setBanner({
      message:
        targets.length === 1
          ? `Prepared "${targets[0]!.name}" for download`
          : `Prepared ${targets.length} items for download`,
    });
  };

  // Valid destinations for the Move dialog (never move a folder into itself or a descendant).
  const moveDestinations = React.useMemo(() => {
    if (!moveIds) return [];
    const movingFolderIds = moveIds.filter((id) => items.find((item) => item.id === id)?.kind === "folder");
    return items.filter((item) => {
      if (item.kind !== "folder" || item.trashed) return false;
      return !movingFolderIds.some((folderId) => isDescendantOrSelf(items, folderId, item.id));
    });
  }, [items, moveIds]);

  const heading =
    section === "drive"
      ? currentFolder?.name ?? "My files"
      : sectionsMeta.find((entry) => entry.id === section)?.label ?? "My files";

  const hasActiveFilters = query.trim().length > 0 || filter !== "all";
  const allSelectedStarred = selectedItems.length > 0 && selectedItems.every((item) => item.starred);
  const mark = brandMark ?? <BrandMark />;

  function renderItemMenu(item: FileManagerItem) {
    return (
      <Menu>
        <MenuTrigger
          render={
            <Button
              size="icon-xs"
              variant="standard"
              aria-label={`More actions for ${item.name}`}
              className="relative z-10"
            />
          }
        >
          <Icon name="more" />
        </MenuTrigger>
        <MenuContent align="end">
          {item.trashed ? (
            <>
              <MenuItem icon={<Icon name="restore" />} onClick={() => void restoreItems([item.id])}>
                Restore
              </MenuItem>
              <MenuItem icon={<Icon name="info" />} onClick={() => setInspectedId(item.id)}>
                Details
              </MenuItem>
              <MenuSeparator />
              <MenuItem
                icon={<Icon name="trash" />}
                className="text-error"
                onClick={() => setDeleteIds([item.id])}
              >
                Delete permanently
              </MenuItem>
            </>
          ) : (
            <>
              {item.kind === "folder" && (
                <MenuItem icon={<Icon name="drive" />} onClick={() => openFolder(item.id)}>
                  Open folder
                </MenuItem>
              )}
              <MenuItem icon={<Icon name="info" />} onClick={() => setInspectedId(item.id)}>
                Details
              </MenuItem>
              <MenuItem icon={<Icon name="rename" />} onClick={() => openRenameDialog(item)}>
                Rename
              </MenuItem>
              <MenuItem icon={<Icon name="move" />} onClick={() => openMoveDialog([item.id])}>
                Move to…
              </MenuItem>
              <MenuItem icon={<Icon name={item.starred ? "starFilled" : "star"} />} onClick={() => toggleStarItems([item.id])}>
                {item.starred ? "Remove star" : "Add star"}
              </MenuItem>
              {item.kind !== "folder" && (
                <MenuItem icon={<Icon name="download" />} onClick={() => downloadItems([item])}>
                  Download
                </MenuItem>
              )}
              <MenuSeparator />
              <MenuItem icon={<Icon name="trash" />} className="text-error" onClick={() => void trashItems([item.id])}>
                Move to trash
              </MenuItem>
            </>
          )}
        </MenuContent>
      </Menu>
    );
  }

  return (
    <div
      ref={rootRef}
      data-slot="file-manager"
      className={cn(
        "@container/shell flex h-dvh w-full overflow-hidden bg-surface-container text-on-surface",
        width === null && "[&_[data-slot=navigation-rail]]:transition-none",
        className,
      )}
    >
      {/* Hidden native file input triggered by Upload buttons and FAB. */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        tabIndex={-1}
        aria-hidden="true"
        className="hidden"
        onChange={(event) => {
          if (event.target.files) handleFilesSelected(event.target.files);
          event.target.value = "";
        }}
      />

      {/* Medium and wide containers: adaptive Material 3 navigation rail */}
      <div className="hidden h-full shrink-0 flex-col overflow-y-auto @2xl/shell:flex">
        <NavigationRail
          aria-label={`${brandName} sidebar navigation`}
          expanded={railExpanded}
          className="flex-1"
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
                color="primary-container"
                icon={<Icon name="upload" />}
                aria-label="Upload files"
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
                  <span className={cn("overflow-hidden text-title-medium whitespace-nowrap transition-[padding] spring-spatial-default", railExpanded ? "ps-3" : "ps-0")}>
                    Upload
                  </span>
                </span>
              </Fab>
            </>
          }
        >
          {sectionsMeta.map((entry) => (
            <NavigationRailItem
              key={entry.id}
              render={<button type="button" />}
              icon={<Icon name={entry.icon} />}
              label={entry.label}
              badge={entry.id === "trash" && trashCount > 0 ? trashCount : undefined}
              active={section === entry.id}
              onClick={() => switchSection(entry.id)}
            />
          ))}
        </NavigationRail>

        {/* Storage indicator when rail is expanded */}
        {railExpanded && (
          <div className="mx-4 mb-5 flex flex-col gap-2 rounded-shape-large bg-surface-container-low p-3.5">
            <div className="flex items-center justify-between gap-2 text-label-medium">
              <span className="text-on-surface">Storage</span>
              <span className="tabular-nums text-on-surface-variant">{storagePercent}%</span>
            </div>
            <LinearProgress value={storagePercent} aria-label="Storage used" />
            <p className="text-body-small tabular-nums text-on-surface-variant">
              {formatBytes(usedBytes)} of {formatBytes(storageQuotaBytes)} used
            </p>
          </div>
        )}
      </div>

      {/* Main column */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {/* Compact header */}
        <header className="flex shrink-0 items-center gap-2.5 px-4 py-3 @2xl/shell:hidden">
          {mark}
          <span className="min-w-0 flex-1 truncate font-brand text-title-large font-semibold">{brandName}</span>
          {section !== "trash" && (
            <>
              <Button
                size="icon-sm"
                variant="standard"
                aria-label="New folder"
                onClick={() => {
                  setNewFolderName("");
                  setNewFolderError(null);
                  setNewFolderOpen(true);
                }}
              >
                <Icon name="folderPlus" />
              </Button>
              <Button size="sm" variant="filled" icon={<Icon name="upload" />} onClick={() => fileInputRef.current?.click()}>
                Upload
              </Button>
            </>
          )}
        </header>

        {/* Rounded workspace surface */}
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
            if (event.dataTransfer?.files?.length) handleFilesSelected(event.dataTransfer.files);
          }}
          className="@container/main relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-t-shape-extra-large bg-surface @2xl/shell:my-3 @2xl/shell:me-3 @2xl/shell:rounded-shape-extra-large"
        >
          {/* Drag-and-drop overlay */}
          {draggingOver && (
            <div className="pointer-events-none absolute inset-3 z-30 flex flex-col items-center justify-center gap-3 rounded-shape-extra-large border-2 border-dashed border-primary bg-primary-container/80 p-6 text-center text-on-primary-container backdrop-blur-xs">
              <Shape name="soft-burst" className="size-16 text-primary" />
              <p className="font-brand text-title-large font-semibold">
                Drop files to upload into {section === "drive" ? currentFolder?.name ?? "My files" : "My files"}
              </p>
              <p className="text-body-medium">Release to add them to this folder right away.</p>
            </div>
          )}

          {/* Workspace header + search + actions */}
          <div className="flex shrink-0 flex-col gap-3 border-b border-outline-variant/60 px-4 pt-4 pb-3 @xl/main:px-6 @xl/main:pt-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 flex-col gap-0.5">
                {section === "drive" ? (
                  <Breadcrumb aria-label="Folder path">
                    <BreadcrumbItem
                      current={breadcrumbs.length === 0}
                      render={breadcrumbs.length === 0 ? undefined : <button type="button" />}
                      onClick={breadcrumbs.length === 0 ? undefined : () => openFolder(null)}
                      icon={<Icon name="drive" className="size-4" />}
                    >
                      My files
                    </BreadcrumbItem>
                    {breadcrumbs.map((folder, index) => {
                      const isLast = index === breadcrumbs.length - 1;
                      return (
                        <BreadcrumbItem
                          key={folder.id}
                          current={isLast}
                          render={isLast ? undefined : <button type="button" />}
                          onClick={isLast ? undefined : () => openFolder(folder.id)}
                        >
                          {folder.name}
                        </BreadcrumbItem>
                      );
                    })}
                  </Breadcrumb>
                ) : (
                  <span className="text-label-large text-primary">{brandName}</span>
                )}
                <h2 className="truncate font-brand text-headline-small font-bold tracking-tight text-on-surface @xl/main:text-headline-medium">
                  {heading}
                </h2>
              </div>

              <div className="flex w-full flex-wrap items-center gap-2 @xl/main:w-auto">
                <TextField
                  label="Search files"
                  variant="pill"
                  size="sm"
                  value={query}
                  onValueChange={(value) => setQuery(String(value))}
                  leadingIcon={<Icon name="search" />}
                  clearable
                  onClear={() => setQuery("")}
                  className="min-w-0 flex-1 @xl/main:w-64 @xl/main:flex-none"
                />
                {section === "trash" ? (
                  <Button
                    size="sm"
                    variant="outlined"
                    disabled={trashCount === 0}
                    icon={<Icon name="trash" />}
                    onClick={() => setDeleteIds(items.filter((item) => item.trashed).map((item) => item.id))}
                  >
                    Empty trash
                  </Button>
                ) : (
                  <div className="hidden items-center gap-2 @2xl/shell:flex">
                    <Button
                      size="sm"
                      variant="tonal"
                      icon={<Icon name="folderPlus" />}
                      onClick={() => {
                        setNewFolderName("");
                        setNewFolderError(null);
                        setNewFolderOpen(true);
                      }}
                    >
                      New folder
                    </Button>
                    <Button size="sm" variant="filled" icon={<Icon name="upload" />} onClick={() => fileInputRef.current?.click()}>
                      Upload
                    </Button>
                  </div>
                )}
              </div>
            </div>

            {/* Filters, sort menu, and grid/list toggle */}
            <div className="flex flex-col gap-2.5 @2xl/main:flex-row @2xl/main:items-center @2xl/main:justify-between">
              <div
                role="group"
                aria-label="Filter by type"
                className="flex min-w-0 items-center gap-1.5 overflow-x-auto pb-0.5"
              >
                {filterChips.map((chip) => (
                  <FilterChip
                    key={chip.id}
                    pressed={filter === chip.id}
                    onPressedChange={() => setFilter(chip.id)}
                  >
                    {chip.label}
                  </FilterChip>
                ))}
              </div>

              <div className="flex shrink-0 items-center justify-between gap-2 @2xl/main:justify-end">
                <span className="text-label-medium tabular-nums text-on-surface-variant">
                  {visibleItems.length} {visibleItems.length === 1 ? "item" : "items"}
                </span>
                <div className="flex items-center gap-2">

                <Menu>
                  <MenuTrigger
                    render={
                      <Button
                        size="xs"
                        variant="outlined"
                        icon={<Icon name="sort" className="size-4" />}
                        aria-label={`Sort by ${sortKey}, ${sortDir}`}
                      />
                    }
                  >
                    {sortKey === "name" ? "Name" : sortKey === "modified" ? "Modified" : "Size"}
                  </MenuTrigger>
                  <MenuContent align="end">
                    <MenuRadioGroup
                      value={sortKey}
                      onValueChange={(value) => setSortKey(value as FileSortKey)}
                    >
                      <MenuRadioItem value="name">Name</MenuRadioItem>
                      <MenuRadioItem value="modified">Modified</MenuRadioItem>
                      <MenuRadioItem value="size">Size</MenuRadioItem>
                    </MenuRadioGroup>
                    <MenuSeparator />
                    <MenuItem onClick={() => setSortDir((prev) => (prev === "ascending" ? "descending" : "ascending"))}>
                      Order: {sortDir === "ascending" ? "Ascending" : "Descending"}
                    </MenuItem>
                  </MenuContent>
                </Menu>

                <ConnectedButtonGroup
                  aria-label="View mode"
                  size="xs"
                  value={[view]}
                  onValueChange={(next) => {
                    const picked = next[0] as FileViewMode | undefined;
                    if (picked) setView(picked);
                  }}
                >
                  <ConnectedButton value="grid" aria-label="Grid view">
                    <Icon name="grid" className="size-4" />
                  </ConnectedButton>
                  <ConnectedButton value="list" aria-label="List view">
                    <Icon name="list" className="size-4" />
                  </ConnectedButton>
                </ConnectedButtonGroup>
                </div>
              </div>
            </div>
          </div>

          {/* Scrollable browser surface */}
          <div className="relative flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-4 pt-4 pb-24 @xl/main:px-6 @xl/main:pt-5">
            {/* Live status banner with optional undo */}
            {banner && (
              <div
                role="status"
                aria-live="polite"
                className="flex flex-wrap items-center justify-between gap-2 rounded-shape-large bg-inverse-surface px-4 py-2.5 text-body-medium text-inverse-on-surface"
              >
                <span>{banner.message}</span>
                <div className="flex items-center gap-1">
                  {banner.undo && (
                    <Button
                      size="xs"
                      variant="text"
                      className="text-inverse-primary"
                      onClick={() => {
                        const action = banner.undo;
                        setBanner(null);
                        action?.();
                      }}
                    >
                      Undo
                    </Button>
                  )}
                  <Button
                    size="icon-xs"
                    variant="standard"
                    aria-label="Dismiss notification"
                    className="text-inverse-on-surface"
                    onClick={() => setBanner(null)}
                  >
                    <Icon name="close" className="size-4" />
                  </Button>
                </div>
              </div>
            )}

            {/* Active / recent upload queue */}
            {uploads.length > 0 && (
              <section
                aria-label="Uploads"
                className="flex flex-col gap-2.5 rounded-shape-large border border-outline-variant/60 bg-surface-container-low p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-title-small text-on-surface">
                    Uploads ({uploads.filter((job) => job.status === "done").length}/{uploads.length})
                  </span>
                  <Button size="xs" variant="text" onClick={() => setUploads([])}>
                    Clear
                  </Button>
                </div>
                <ul className="flex flex-col gap-2">
                  {uploads.map((job) => (
                    <li
                      key={job.id}
                      className="flex flex-col gap-1.5 rounded-shape-medium bg-surface px-3 py-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className={cn(
                              "grid size-6 shrink-0 place-items-center rounded-shape-full",
                              job.status === "error"
                                ? "bg-error-container text-on-error-container"
                                : job.status === "done"
                                  ? "bg-secondary-container text-on-secondary-container"
                                  : "bg-primary-container text-on-primary-container",
                            )}
                          >
                            <Icon
                              name={job.status === "error" ? "alert" : job.status === "done" ? "check" : "upload"}
                              className="size-3.5"
                            />
                          </span>
                          <span className="truncate text-label-large text-on-surface">{job.file.name}</span>
                          <span className="shrink-0 text-body-small tabular-nums text-on-surface-variant">
                            {formatBytes(job.file.size || 240_000)}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          {job.status === "error" && (
                            <Button size="xs" variant="tonal" onClick={() => retryUpload(job.id)}>
                              Retry
                            </Button>
                          )}
                          <Button
                            size="icon-xs"
                            variant="standard"
                            aria-label={`Dismiss upload ${job.file.name}`}
                            onClick={() => setUploads((prev) => prev.filter((entry) => entry.id !== job.id))}
                          >
                            <Icon name="close" className="size-4" />
                          </Button>
                        </div>
                      </div>
                      {job.status === "uploading" && (
                        <LinearProgress value={job.progress} wavy aria-label={`Uploading ${job.file.name}`} />
                      )}
                      {job.status === "error" && job.error && (
                        <p role="alert" className="text-body-small text-error">
                          {job.error}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Trash context callout */}
            {section === "trash" && visibleItems.length > 0 && (
              <p className="rounded-shape-medium bg-surface-container-low px-4 py-2.5 text-body-small text-on-surface-variant">
                Items in Trash can be restored to their original folder or permanently deleted.
              </p>
            )}

            {/* Empty states */}
            {visibleItems.length === 0 ? (
              <div className="my-auto flex flex-col items-center justify-center gap-3 py-14 text-center">
                <span className="relative grid size-20 place-items-center text-secondary-container">
                  <Shape
                    name={hasActiveFilters ? "ghostish" : section === "trash" ? "cookie-7" : section === "starred" ? "sunny" : "flower"}
                    className="size-20"
                  />
                  <Icon
                    name={hasActiveFilters ? "search" : section === "trash" ? "trash" : section === "starred" ? "star" : "drive"}
                    className="absolute size-8 text-on-secondary-container"
                  />
                </span>
                <div className="flex max-w-sm flex-col gap-1">
                  <h3 className="font-brand text-title-large font-semibold text-on-surface">
                    {hasActiveFilters
                      ? "No matching items"
                      : section === "trash"
                        ? "Trash is empty"
                        : section === "starred"
                          ? "Nothing starred yet"
                          : section === "shared"
                            ? "No shared files"
                            : "This folder is empty"}
                  </h3>
                  <p className="text-body-medium text-on-surface-variant">
                    {hasActiveFilters
                      ? "Try another search term or clear your active type filter."
                      : section === "trash"
                        ? "Deleted files and folders will appear here before permanent removal."
                        : section === "starred"
                          ? "Star important files or folders to pin them here for quick access."
                          : "Drop files onto this surface, upload from your device, or create a subfolder."}
                  </p>
                </div>
                <div className="mt-1 flex flex-wrap justify-center gap-2">
                  {hasActiveFilters ? (
                    <Button
                      size="sm"
                      variant="tonal"
                      onClick={() => {
                        setQuery("");
                        setFilter("all");
                      }}
                    >
                      Clear filters
                    </Button>
                  ) : (
                    section === "drive" && (
                      <>
                        <Button size="sm" variant="filled" icon={<Icon name="upload" />} onClick={() => fileInputRef.current?.click()}>
                          Upload files
                        </Button>
                        <Button
                          size="sm"
                          variant="tonal"
                          icon={<Icon name="folderPlus" />}
                          onClick={() => {
                            setNewFolderName("");
                            setNewFolderError(null);
                            setNewFolderOpen(true);
                          }}
                        >
                          New folder
                        </Button>
                      </>
                    )
                  )}
                </div>
              </div>
            ) : view === "grid" ? (
              <div className="flex flex-col gap-6">
                {/* Folders section */}
                {visibleFolders.length > 0 && (
                  <section aria-labelledby="fm-folders-heading" className="flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 id="fm-folders-heading" className="text-title-small text-on-surface-variant">
                        Folders ({visibleFolders.length})
                      </h3>
                      <Button size="xs" variant="text" onClick={toggleSelectAll}>
                        {allVisibleSelected ? "Clear selection" : "Select all"}
                      </Button>
                    </div>
                    <ul className="grid grid-cols-1 gap-3 @md/main:grid-cols-2 @3xl/main:grid-cols-3">
                      {visibleFolders.map((folder) => {
                        const selected = selectedIds.has(folder.id);
                        const count = childCountByFolder.get(folder.id) ?? 0;
                        const visual = kindVisuals.folder;
                        return (
                          <li
                            key={folder.id}
                            data-selected={selected ? "" : undefined}
                            className={cn(
                              "group relative flex items-center gap-2 rounded-shape-large border px-2.5 py-2.5 transition-[background-color,border-color,box-shadow] spring-effects-fast",
                              selected
                                ? "border-primary bg-secondary-container/75 text-on-secondary-container"
                                : "border-outline-variant/60 bg-surface-container-low text-on-surface hover:border-outline-variant hover:bg-surface-container",
                            )}
                          >
                            <Checkbox
                              aria-label={`Select ${folder.name}`}
                              checked={selected}
                              onCheckedChange={(checked) => toggleSelect(folder.id, checked)}
                              className="relative z-10 size-8"
                            />
                            <span className={cn("relative grid size-9 shrink-0 place-items-center", selected ? "text-primary" : "text-primary-container")}>
                              <Shape name={visual.shape} className="size-9" />
                              <Icon
                                name="drive"
                                className={cn("absolute size-4", selected ? "text-on-primary" : "text-on-primary-container")}
                              />
                            </span>
                            <div className="flex min-w-0 flex-1 flex-col">
                              <button
                                type="button"
                                onClick={() => (folder.trashed ? setInspectedId(folder.id) : openFolder(folder.id))}
                                className="focus-ring truncate rounded-shape-small text-start text-title-small text-current outline-none after:absolute after:inset-0 after:rounded-shape-large after:content-['']"
                              >
                                {folder.name}
                              </button>
                              <span className="truncate text-body-small text-on-surface-variant">
                                {count} {count === 1 ? "item" : "items"}
                                {query.trim() ? ` · ${pathLabel(items, folder.parentId)}` : ""}
                              </span>
                            </div>
                            <div className="relative z-10 flex shrink-0 items-center">
                              <Button
                                size="icon-xs"
                                variant="standard"
                                aria-label={folder.starred ? `Remove star from ${folder.name}` : `Star ${folder.name}`}
                                aria-pressed={Boolean(folder.starred)}
                                className={folder.starred ? "text-primary" : "opacity-70 group-hover:opacity-100"}
                                onClick={() => toggleStarItems([folder.id])}
                              >
                                <Icon name={folder.starred ? "starFilled" : "star"} className="size-4" />
                              </Button>
                              {renderItemMenu(folder)}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                )}

                {/* Files section */}
                {visibleFiles.length > 0 && (
                  <section aria-labelledby="fm-files-heading" className="flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 id="fm-files-heading" className="text-title-small text-on-surface-variant">
                        Files ({visibleFiles.length})
                      </h3>
                      {visibleFolders.length === 0 && (
                        <Button size="xs" variant="text" onClick={toggleSelectAll}>
                          {allVisibleSelected ? "Clear selection" : "Select all"}
                        </Button>
                      )}
                    </div>
                    <ul className="grid grid-cols-1 gap-3.5 @sm/main:grid-cols-2 @xl/main:grid-cols-3 @4xl/main:grid-cols-4">
                      {visibleFiles.map((file) => {
                        const selected = selectedIds.has(file.id);
                        const visual = kindVisuals[file.kind];
                        return (
                          <li
                            key={file.id}
                            data-selected={selected ? "" : undefined}
                            className={cn(
                              "group relative flex flex-col overflow-hidden rounded-shape-large border p-2.5 transition-[background-color,border-color,box-shadow] spring-effects-fast",
                              selected
                                ? "border-primary bg-secondary-container/75 text-on-secondary-container shadow-elevation-1"
                                : "border-outline-variant/60 bg-surface-container-low text-on-surface hover:border-outline-variant hover:bg-surface-container",
                            )}
                          >
                            {/* Expressive geometric preview stage */}
                            <div
                              className={cn(
                                "relative flex h-32 items-center justify-center overflow-hidden rounded-shape-medium",
                                visual.stage,
                              )}
                            >
                              <Shape
                                name={visual.shape}
                                className={cn(
                                  "size-24 transition-transform spring-spatial-default group-hover:scale-105",
                                  visual.accent,
                                )}
                              />
                              <span
                                className={cn(
                                  "absolute grid size-11 place-items-center rounded-shape-medium shadow-elevation-1",
                                  visual.container,
                                )}
                              >
                                <Icon name={visual.icon} className="size-5.5" />
                              </span>
                              <span className="absolute start-2.5 bottom-2.5 rounded-shape-small bg-surface/85 px-2 py-0.5 font-mono text-[11px] font-medium text-on-surface backdrop-blur-xs">
                                {fileExtension(file.name, file.kind)}
                              </span>
                              {file.sharedWith && file.sharedWith.length > 0 && (
                                <AvatarGroup size="xs" max={2} className="absolute end-2.5 bottom-2 z-10">
                                  {file.sharedWith.map((person) => (
                                    <Avatar key={person.name} alt={person.name} src={person.avatarSrc} size="xs" />
                                  ))}
                                </AvatarGroup>
                              )}

                              {/* Top controls over preview stage */}
                              <div className="absolute inset-x-1.5 top-1.5 z-10 flex items-center justify-between gap-1">
                                <Checkbox
                                  aria-label={`Select ${file.name}`}
                                  checked={selected}
                                  onCheckedChange={(checked) => toggleSelect(file.id, checked)}
                                  className="size-8 rounded-shape-full bg-surface/80 backdrop-blur-xs"
                                />
                                <div className="flex items-center gap-0.5 rounded-shape-full bg-surface/80 p-0.5 backdrop-blur-xs">
                                  <Button
                                    size="icon-xs"
                                    variant="standard"
                                    aria-label={file.starred ? `Remove star from ${file.name}` : `Star ${file.name}`}
                                    aria-pressed={Boolean(file.starred)}
                                    className={file.starred ? "text-primary" : undefined}
                                    onClick={() => toggleStarItems([file.id])}
                                  >
                                    <Icon name={file.starred ? "starFilled" : "star"} className="size-4" />
                                  </Button>
                                  {renderItemMenu(file)}
                                </div>
                              </div>
                            </div>

                            {/* File metadata footer */}
                            <div className="flex min-w-0 flex-col gap-0.5 px-1 pt-2.5 pb-0.5">
                              <button
                                type="button"
                                onClick={() => setInspectedId(file.id)}
                                className="focus-ring truncate rounded-shape-small text-start text-title-small text-current outline-none after:absolute after:inset-0 after:rounded-shape-large after:content-['']"
                              >
                                {file.name}
                              </button>
                              <span className="truncate text-body-small tabular-nums text-on-surface-variant">
                                {formatBytes(file.size)} · {formatDate(file.modifiedAt)}
                              </span>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                )}
              </div>
            ) : (
              /* List view: accessible sortable Table */
              <Table aria-label={`${heading} list`} variant="outlined">
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12 px-2">
                      <Checkbox
                        aria-label="Select all visible items"
                        checked={allVisibleSelected}
                        indeterminate={someVisibleSelected}
                        onCheckedChange={() => toggleSelectAll()}
                      />
                    </TableHead>
                    <TableHead sort={columnSort("name")} onSort={() => toggleSortColumn("name")}>
                      Name
                    </TableHead>
                    <TableHead className="hidden @xl/main:table-cell">Kind</TableHead>
                    <TableHead className="hidden @2xl/main:table-cell">Owner</TableHead>
                    <TableHead
                      sort={columnSort("modified")}
                      onSort={() => toggleSortColumn("modified")}
                      className="hidden @lg/main:table-cell"
                    >
                      Modified
                    </TableHead>
                    <TableHead numeric sort={columnSort("size")} onSort={() => toggleSortColumn("size")}>
                      Size
                    </TableHead>
                    <TableHead className="w-22 text-end">
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleItems.map((item) => {
                    const selected = selectedIds.has(item.id);
                    const visual = kindVisuals[item.kind];
                    const count = item.kind === "folder" ? childCountByFolder.get(item.id) ?? 0 : 0;
                    return (
                      <TableRow key={item.id} selected={selected}>
                        <TableCell className="w-12 px-2">
                          <Checkbox
                            aria-label={`Select ${item.name}`}
                            checked={selected}
                            onCheckedChange={(checked) => toggleSelect(item.id, checked)}
                          />
                        </TableCell>
                        <TableCell className="max-w-72">
                          <div className="flex min-w-0 items-center gap-3">
                            <span className={cn("grid size-8 shrink-0 place-items-center rounded-shape-small", visual.container)}>
                              <Icon name={visual.icon} className="size-4.5" />
                            </span>
                            <div className="flex min-w-0 flex-col">
                              <button
                                type="button"
                                onClick={() =>
                                  item.kind === "folder" && !item.trashed ? openFolder(item.id) : setInspectedId(item.id)
                                }
                                className="focus-ring truncate rounded-shape-small text-start text-title-small text-current underline-offset-2 hover:underline"
                              >
                                {item.name}
                              </button>
                              <span className="truncate text-body-small text-on-surface-variant @lg/main:hidden">
                                {item.kind === "folder" ? `${count} items` : formatDate(item.modifiedAt)}
                              </span>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="hidden text-on-surface-variant @xl/main:table-cell">
                          {visual.label}
                        </TableCell>
                        <TableCell className="hidden text-on-surface-variant @2xl/main:table-cell">
                          {item.owner}
                        </TableCell>
                        <TableCell className="hidden whitespace-nowrap text-on-surface-variant @lg/main:table-cell">
                          {formatDate(item.modifiedAt)}
                        </TableCell>
                        <TableCell numeric className="whitespace-nowrap text-on-surface-variant">
                          {item.kind === "folder" ? `${count} items` : formatBytes(item.size)}
                        </TableCell>
                        <TableCell className="w-22 px-2">
                          <div className="flex items-center justify-end gap-0.5">
                            <Button
                              size="icon-xs"
                              variant="standard"
                              aria-label={item.starred ? `Remove star from ${item.name}` : `Star ${item.name}`}
                              aria-pressed={Boolean(item.starred)}
                              className={item.starred ? "text-primary" : undefined}
                              onClick={() => toggleStarItems([item.id])}
                            >
                              <Icon name={item.starred ? "starFilled" : "star"} className="size-4" />
                            </Button>
                            {renderItemMenu(item)}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </div>

          {/* Floating Material 3 Expressive contextual selection toolbar */}
          {selectedIds.size > 0 && (
            <div className="pointer-events-none absolute inset-x-3 bottom-4 z-20 flex justify-center">
              <Toolbar
                variant="floating"
                color="vibrant"
                aria-label="Selection actions"
                className="pointer-events-auto h-auto max-w-full flex-wrap justify-center gap-1 px-2.5 py-2"
              >
                <span className="px-2 text-label-large font-semibold tabular-nums">
                  {selectedIds.size} selected
                </span>
                <ToolbarSeparator orientation="vertical" />
                {section === "trash" ? (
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
                      onClick={() => void restoreItems(Array.from(selectedIds))}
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
                      Delete permanently
                    </ToolbarButton>
                  </>
                ) : (
                  <>
                    <ToolbarButton
                      render={
                        <Button
                          size="icon-sm"
                          variant="standard"
                          aria-label={allSelectedStarred ? "Unstar selected" : "Star selected"}
                        />
                      }
                      onClick={() => toggleStarItems(Array.from(selectedIds))}
                    >
                      <Icon name={allSelectedStarred ? "starFilled" : "star"} className="size-5" />
                    </ToolbarButton>
                    <ToolbarButton
                      render={<Button size="icon-sm" variant="standard" aria-label="Move selected" />}
                      onClick={() => openMoveDialog(Array.from(selectedIds))}
                    >
                      <Icon name="move" className="size-5" />
                    </ToolbarButton>
                    <ToolbarButton
                      render={<Button size="icon-sm" variant="standard" aria-label="Download selected" />}
                      onClick={() => downloadItems(selectedItems)}
                    >
                      <Icon name="download" className="size-5" />
                    </ToolbarButton>
                    <ToolbarButton
                      render={<Button size="icon-sm" variant="standard" aria-label="Move selected to trash" />}
                      onClick={() => void trashItems(Array.from(selectedIds))}
                    >
                      <Icon name="trash" className="size-5" />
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

        {/* Compact bottom navigation bar */}
        <NavigationBar aria-label={`${brandName} bottom navigation`} className="shrink-0 @2xl/shell:hidden">
          {sectionsMeta
            .filter((entry) => entry.id !== "recent")
            .map((entry) => (
              <NavigationBarItem
                key={entry.id}
                render={<button type="button" />}
                icon={<Icon name={entry.icon} />}
                label={entry.label}
                badge={entry.id === "trash" && trashCount > 0 ? trashCount : undefined}
                active={section === entry.id}
                onClick={() => switchSection(entry.id)}
              />
            ))}
        </NavigationBar>
      </div>

      {/* File & folder details inspector SideSheet */}
      <SideSheet open={inspectedItem !== null} onOpenChange={(open) => !open && setInspectedId(null)}>
        <SideSheetContent>
          {inspectedItem && (
            <>
              <SideSheetHeader
                action={
                  <SideSheetClose
                    render={<Button size="icon" variant="standard" aria-label="Close details" />}
                  >
                    <Icon name="close" />
                  </SideSheetClose>
                }
              >
                <SideSheetTitle>{inspectedItem.name}</SideSheetTitle>
                <SideSheetDescription>
                  {kindVisuals[inspectedItem.kind].label}
                  {inspectedItem.kind === "folder"
                    ? ` · ${childCountByFolder.get(inspectedItem.id) ?? 0} items`
                    : ` · ${formatBytes(inspectedItem.size)}`}
                </SideSheetDescription>
              </SideSheetHeader>

              <SideSheetBody className="flex flex-col gap-5">
                <div
                  className={cn(
                    "relative flex h-44 items-center justify-center overflow-hidden rounded-shape-extra-large",
                    kindVisuals[inspectedItem.kind].stage,
                  )}
                >
                  <Shape
                    name={kindVisuals[inspectedItem.kind].shape}
                    className={cn("size-32", kindVisuals[inspectedItem.kind].accent)}
                  />
                  <span
                    className={cn(
                      "absolute grid size-14 place-items-center rounded-shape-large shadow-elevation-1",
                      kindVisuals[inspectedItem.kind].container,
                    )}
                  >
                    <Icon name={kindVisuals[inspectedItem.kind].icon} className="size-7" />
                  </span>
                </div>

                {inspectedItem.summary && (
                  <p className="text-body-medium text-pretty text-on-surface-variant">{inspectedItem.summary}</p>
                )}

                <Divider />

                <dl className="grid grid-cols-[6rem_minmax(0,1fr)] gap-y-2.5 text-body-medium">
                  <dt className="text-on-surface-variant">Location</dt>
                  <dd className="truncate text-on-surface">{pathLabel(items, inspectedItem.parentId)}</dd>
                  <dt className="text-on-surface-variant">Owner</dt>
                  <dd className="text-on-surface">{inspectedItem.owner}</dd>
                  <dt className="text-on-surface-variant">Modified</dt>
                  <dd className="tabular-nums text-on-surface">{formatDate(inspectedItem.modifiedAt)}</dd>
                  <dt className="text-on-surface-variant">Size</dt>
                  <dd className="tabular-nums text-on-surface">
                    {inspectedItem.kind === "folder"
                      ? `${childCountByFolder.get(inspectedItem.id) ?? 0} items`
                      : formatBytes(inspectedItem.size)}
                  </dd>
                </dl>

                {inspectedItem.sharedWith && inspectedItem.sharedWith.length > 0 && (
                  <>
                    <Divider />
                    <div className="flex flex-col gap-2.5">
                      <h4 className="text-title-small text-on-surface">People with access</h4>
                      <ul className="flex flex-col gap-2">
                        {inspectedItem.sharedWith.map((person) => (
                          <li key={person.name} className="flex items-center justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-2.5">
                              <Avatar alt={person.name} src={person.avatarSrc} size="sm" />
                              <span className="truncate text-body-medium text-on-surface">{person.name}</span>
                            </div>
                            {person.role && (
                              <span className="text-label-medium text-on-surface-variant">{person.role}</span>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </>
                )}
              </SideSheetBody>

              <SideSheetActions className="flex-wrap justify-between">
                {inspectedItem.trashed ? (
                  <>
                    <Button
                      size="sm"
                      variant="filled"
                      icon={<Icon name="restore" />}
                      onClick={() => {
                        void restoreItems([inspectedItem.id]);
                        setInspectedId(null);
                      }}
                    >
                      Restore
                    </Button>
                    <Button
                      size="sm"
                      variant="outlined"
                      className="text-error"
                      onClick={() => setDeleteIds([inspectedItem.id])}
                    >
                      Delete permanently
                    </Button>
                  </>
                ) : (
                  <>
                    <div className="flex items-center gap-2">
                      {inspectedItem.kind === "folder" ? (
                        <Button
                          size="sm"
                          variant="filled"
                          onClick={() => {
                            openFolder(inspectedItem.id);
                            setInspectedId(null);
                          }}
                        >
                          Open folder
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="filled"
                          icon={<Icon name="download" />}
                          onClick={() => downloadItems([inspectedItem])}
                        >
                          Download
                        </Button>
                      )}
                      <Button size="sm" variant="tonal" onClick={() => openRenameDialog(inspectedItem)}>
                        Rename
                      </Button>
                    </div>
                    <Button
                      size="icon-sm"
                      variant="standard"
                      aria-label={`Move ${inspectedItem.name} to trash`}
                      className="text-error"
                      onClick={() => void trashItems([inspectedItem.id])}
                    >
                      <Icon name="trash" />
                    </Button>
                  </>
                )}
              </SideSheetActions>
            </>
          )}
        </SideSheetContent>
      </SideSheet>

      {/* New folder dialog */}
      <Dialog open={newFolderOpen} onOpenChange={setNewFolderOpen}>
        <DialogContent>
          <DialogTitle>New folder</DialogTitle>
          <DialogDescription>
            Create a folder inside {section === "drive" ? currentFolder?.name ?? "My files" : "My files"}.
          </DialogDescription>
          <form onSubmit={createFolder} className="flex flex-col gap-4">
            <TextField
              label="Folder name"
              variant="outlined"
              value={newFolderName}
              onValueChange={(value) => {
                setNewFolderName(String(value));
                setNewFolderError(null);
              }}
              invalid={Boolean(newFolderError)}
              errorText={newFolderError}
              autoFocus
            />
            <DialogActions>
              <DialogClose render={<Button type="button" variant="text" />}>Cancel</DialogClose>
              <Button type="submit" variant="filled">
                Create folder
              </Button>
            </DialogActions>
          </form>
        </DialogContent>
      </Dialog>

      {/* Rename dialog */}
      <Dialog open={renameTarget !== null} onOpenChange={(open) => !open && setRenameTargetId(null)}>
        <DialogContent>
          <DialogTitle>Rename</DialogTitle>
          <DialogDescription>Enter a new name for {renameTarget?.name}.</DialogDescription>
          <form onSubmit={submitRename} className="flex flex-col gap-4">
            <TextField
              label="New name"
              variant="outlined"
              value={renameValue}
              onValueChange={(value) => {
                setRenameValue(String(value));
                setRenameError(null);
              }}
              invalid={Boolean(renameError)}
              errorText={renameError}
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

      {/* Move items dialog */}
      <Dialog open={moveIds !== null} onOpenChange={(open) => !open && setMoveIds(null)}>
        <DialogContent>
          <DialogTitle>Move {moveIds && moveIds.length > 1 ? `${moveIds.length} items` : "item"}</DialogTitle>
          <DialogDescription>Choose a destination folder.</DialogDescription>
          <div role="radiogroup" aria-label="Destination folder" className="flex max-h-64 flex-col gap-1 overflow-y-auto py-1">
            {[
              { id: null as string | null, name: "My files", path: "Root folder" },
              ...moveDestinations.map((folder) => ({
                id: folder.id as string | null,
                name: folder.name,
                path: pathLabel(items, folder.parentId),
              })),
            ].map((dest) => {
              const chosen = moveDestinationId === dest.id;
              return (
                <button
                  key={dest.id ?? "root"}
                  type="button"
                  role="radio"
                  aria-checked={chosen}
                  onClick={() => setMoveDestinationId(dest.id)}
                  className={cn(
                    "state-layer focus-ring flex items-center gap-3 rounded-shape-medium px-3 py-2.5 text-start transition-colors spring-effects-fast",
                    chosen ? "bg-secondary-container text-on-secondary-container" : "text-on-surface hover:bg-surface-container",
                  )}
                >
                  <Icon name="drive" className="size-5 shrink-0" />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-title-small">{dest.name}</span>
                    <span className="truncate text-body-small opacity-80">{dest.path}</span>
                  </span>
                  {chosen && <Icon name="check" className="size-4.5 shrink-0" />}
                </button>
              );
            })}
          </div>
          <DialogActions>
            <DialogClose render={<Button type="button" variant="text" />}>Cancel</DialogClose>
            <Button type="button" variant="filled" onClick={() => void submitMove()}>
              Move here
            </Button>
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
            Delete {deleteIds && deleteIds.length > 1 ? `${deleteIds.length} items` : "item"} permanently?
          </AlertDialogTitle>
          <AlertDialogDescription>
            This cannot be undone. Permanently deleted files will be removed from Trash immediately.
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
