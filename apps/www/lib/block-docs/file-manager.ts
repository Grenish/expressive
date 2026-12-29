import { type BlockDoc, className } from "./types";

export const fileManager: BlockDoc = {
  overview:
    "File manager is an adaptive workspace for browsing, uploading and organizing files inside nested folders. It swaps between a bottom navigation bar, a collapsed rail and an expanded rail with a storage meter based on its own width. Use it for documents, assets and project drives. If you mainly display images with a slideshow viewer use [Photo gallery](/blocks/photo-gallery), and if you need team conversations use [Team chat](/blocks/team-chat).",
  features: [
    "Browse nested folders with breadcrumbs and switch between My files, Starred, Shared, Recent and Trash.",
    "Toggle between grid and sortable list views, filter by file kind, and search across files.",
    "Upload files by button or drag and drop, with inline error messages and a Retry button when an upload fails.",
    "Select multiple items (including select all) and act from a floating toolbar to star, move, download or move to Trash with Undo.",
    "Create folders and rename items with empty and duplicate name checks.",
    "Inspect metadata, location and collaborators in a side sheet, and restore or permanently delete items in Trash.",
  ],
  usage: `import {
  FileManagerBlock,
  type FileManagerItem,
} from "@/components/expressive/blocks/file-manager";

export function Drive({ initialItems }: { initialItems: FileManagerItem[] }) {
  return (
    <FileManagerBlock
      className="h-dvh"
      brandName="Workspace"
      initialItems={initialItems}
      storageQuotaBytes={100_000_000_000}
      onUpload={async (files, parentId) => {
        const body = new FormData();
        files.forEach((file) => body.append("files", file));
        if (parentId) body.append("parentId", parentId);
        const res = await fetch("/api/files/upload", { method: "POST", body });
        if (!res.ok) throw new Error("Upload failed. Try again.");
      }}
      onTrash={async (ids) => {
        await fetch("/api/files/trash", {
          method: "POST",
          body: JSON.stringify({ ids }),
        });
      }}
    />
  );
}`,
  guides: [
    {
      title: "Connect uploads with retry",
      intro: [
        "When the user picks or drops files, the block calls `onUpload(files, parentId)`. Throw an `Error` with a short message to keep the file out of the list and show an alert with a Retry button.",
      ],
      code: `<FileManagerBlock
  onUpload={async (files, parentId) => {
    for (const file of files) {
      const presign = await fetch("/api/storage/presign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: file.name, type: file.type, parentId }),
      }).then((res) => res.json());

      const put = await fetch(presign.url, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: file,
      });
      if (!put.ok) throw new Error(\`Could not upload \${file.name}.\`);
    }
  }}
/>`,
      tips: [
        "The upload bar shows indeterminate progress at 45% until `onUpload` resolves or rejects. It does not accept per-byte progress updates.",
        "If the user uploads while in Starred, Shared, Recent or Trash, the block switches to My files root and passes `parentId: null`.",
      ],
    },
    {
      title: "Wire folder and item mutations",
      intro: [
        "The block keeps its own copy of `items` after mount and awaits your callbacks before updating local state. Wire the callbacks you need to keep your backend in sync.",
      ],
      code: `<FileManagerBlock
  initialItems={items}
  onCreateFolder={(folder) => api.createFolder(folder)}
  onRename={(item, nextName) => api.renameItem(item.id, nextName)}
  onMove={(ids, targetFolderId) => api.moveItems(ids, targetFolderId)}
  onRestore={(ids) => api.restoreItems(ids)}
  onDelete={(ids) => api.deleteItemsPermanently(ids)}
  onToggleStar={(ids, starred) => api.setStarred(ids, starred)}
  onDownload={(selected) => api.downloadZip(selected.map((i) => i.id))}
/>`,
      tips: [
        "The Move dialog automatically excludes the moving folders and their descendants so users cannot create cycles.",
      ],
    },
  ],
  props: {
    FileManagerBlock: [
      { name: "brandName", type: "string", default: '"Workspace"', description: "Shown in the compact header and navigation labels." },
      { name: "brandMark", type: "ReactNode", description: "Replaces the default `clam-shell` shape mark." },
      { name: "initialItems", type: "FileManagerItem[]", default: "built-in sample items", description: "Initial folders and files." },
      { name: "defaultView", type: '"grid" | "list"', default: '"grid"', description: "Starting layout mode." },
      { name: "defaultSection", type: "FileSection", default: '"drive"', description: "Starting sidebar section." },
      { name: "storageQuotaBytes", type: "number", default: "50_000_000_000", description: "Storage capacity in bytes (50 GB)." },
      { name: "onUpload", type: "(files: File[], parentId: string | null) => void | Promise<void>", description: "Uploads files into `parentId`. Throw an `Error` to show inline retry." },
      { name: "onCreateFolder", type: "(folder: FileManagerItem) => void | Promise<void>", description: "Called when a new folder is created." },
      { name: "onRename", type: "(item: FileManagerItem, nextName: string) => void | Promise<void>", description: "Called when a file or folder is renamed." },
      { name: "onMove", type: "(ids: string[], targetFolderId: string | null) => void | Promise<void>", description: "Called when items are moved. `null` means My files root." },
      { name: "onTrash", type: "(ids: string[]) => void | Promise<void>", description: "Called when items are moved to Trash." },
      { name: "onRestore", type: "(ids: string[]) => void | Promise<void>", description: "Called when items are restored from Trash or Undo." },
      { name: "onDelete", type: "(ids: string[]) => void | Promise<void>", description: "Called after permanent delete confirmation." },
      { name: "onDownload", type: "(items: FileManagerItem[]) => void", description: "Called when downloading one or more files." },
      { name: "onToggleStar", type: "(ids: string[], starred: boolean) => void", description: "Called when starring or unstarring items." },
      className,
    ],
    FileManagerItem: [
      { name: "id / name / owner", type: "string", description: "Unique id, display name and owner name." },
      { name: "kind", type: "FileKind", description: '"folder" | "image" | "document" | "design" | "audio" | "video" | "archive" | "code".' },
      { name: "parentId", type: "string | null", description: "Parent folder id, or `null` for the root of My files." },
      { name: "size", type: "number", description: "Size in bytes. Use `0` for folders." },
      { name: "modifiedAt", type: "string", description: "ISO date string (`YYYY-MM-DD`)." },
      { name: "starred / trashed", type: "boolean", description: "Optional section flags." },
      { name: "sharedWith", type: "FileCollaborator[]", description: "Optional collaborators shown as avatar stacks and in the details sheet." },
      { name: "summary", type: "string", description: "Optional short description shown in the details side sheet." },
    ],
    FileCollaborator: [
      { name: "name", type: "string", description: "Collaborator display name." },
      { name: "role", type: '"Owner" | "Editor" | "Viewer"', description: "Optional role label in the details sheet." },
      { name: "avatarSrc", type: "string", description: "Optional avatar image URL." },
    ],
  },
  accessibility: [
    "Breadcrumbs use a labeled `<nav>` with `aria-current=\"page\"` on the active folder.",
    "List view renders a labeled `<table>` with sortable column headers and an indeterminate select-all checkbox.",
    "Multi-selection exposes a floating `role=\"toolbar\"` labeled `Selection actions`. Pressing Escape clears selection when no dialog or sheet is open.",
    "Status banners use `role=\"status\"` with `aria-live=\"polite\"`, and failed uploads use `role=\"alert\"`.",
    "Permanent deletion requires confirmation in an `AlertDialog`.",
  ],
  notes: [
    "Give the block a height such as `h-dvh`; it measures its own width with `ResizeObserver` to collapse or expand the rail.",
    "The storage meter adds a hardcoded `14.2 GB` sample baseline to the sum of all item sizes (including trashed files), even when you pass custom `initialItems`.",
    "Newly created folders and uploaded files use a hardcoded `modifiedAt` of `\"2026-12-13\"`, and zero-byte uploads display as `240 KB`.",
    "Only `onUpload` catches rejected promises and shows an inline error. `onCreateFolder`, `onRename`, `onMove`, `onTrash`, `onRestore` and `onDelete` do not catch errors.",
    "The compact bottom navigation bar omits the `Recent` section, so users on narrow widths cannot open it.",
    "The upload queue keeps up to 6 entries at once.",
    "Items are held in local state after mount. Updating `initialItems` later does not reset the list.",
  ],
};
