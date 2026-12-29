import { type BlockDoc, className } from "./types";

export const photoGallery: BlockDoc = {
  overview:
    "Photo gallery is an adaptive media library with a Memories carousel, editorial and compact grids, albums and a fullscreen viewer with slideshow playback, pan, zoom and EXIF editing. It switches between a bottom navigation bar, a collapsed rail and an expanded rail based on its own width. Use it for photo collections, portfolios or image libraries. For general documents and nested folders use [File manager](/blocks/file-manager), and for audio tracks use [Music player](/blocks/music-player).",
  features: [
    "Browse Library, Favorites, Albums and Archive with search, category filter chips, sorting and comfortable or compact grid density.",
    "Explore album and highlight cards in the Memories carousel and jump straight into an album or slideshow.",
    "Select multiple photos (including `Shift`+click range selection) and use the floating toolbar to favorite, assign albums, download, archive with Undo or permanently delete.",
    "Open any photo in the fullscreen viewer with slideshow playback, pan, zoom (`100%` to `250%`), `90°` rotation, a filmstrip scrubber and keyboard shortcuts.",
    "Edit captions and add or remove custom tags inside the viewer details drawer.",
    "Add local images by button or drag and drop, and create, rename or delete albums.",
  ],
  usage: `import {
  PhotoGalleryBlock,
  type GalleryAlbum,
  type GalleryPhoto,
} from "@/components/expressive/blocks/photo-gallery";

export function Photos({
  photos,
  albums,
}: {
  photos: GalleryPhoto[];
  albums: GalleryAlbum[];
}) {
  return (
    <PhotoGalleryBlock
      className="h-dvh"
      brandName="Studio"
      initialPhotos={photos}
      initialAlbums={albums}
      onUpload={async (files, albumId) => {
        const body = new FormData();
        files.forEach((file) => body.append("files", file));
        if (albumId) body.append("albumId", albumId);
        const res = await fetch("/api/photos/upload", { method: "POST", body });
        if (!res.ok) throw new Error("Upload failed.");
      }}
      onToggleFavorite={(ids, favorite) =>
        fetch("/api/photos/favorite", {
          method: "POST",
          body: JSON.stringify({ ids, favorite }),
        })
      }
      onUpdatePhoto={(id, patch) =>
        fetch(\`/api/photos/\${id}\`, {
          method: "PATCH",
          body: JSON.stringify(patch),
        })
      }
    />
  );
}`,
  guides: [
    {
      title: "Upload your own photos",
      intro: [
        "Pass `initialPhotos` with your image URLs and wire `onUpload` to save files dropped or picked by the user. Non-image files are rejected before `onUpload` runs. Throw an `Error` from `onUpload` to display an inline alert without adding the photos.",
      ],
      code: `<PhotoGalleryBlock
  initialPhotos={photos}
  initialAlbums={albums}
  onUpload={async (files, albumId) => {
    await storage.uploadImages(files, { albumId });
  }}
  onAlbumsChange={(nextAlbums) => api.saveAlbums(nextAlbums)}
  onAssignAlbum={(photoIds, albumId, action) =>
    api.updateAlbumMembership(photoIds, albumId, action)
  }
/>`,
      tips: [
        "If `src` is omitted or fails to load, the tile falls back to a built-in theme-colored SVG `scene`.",
        "When uploading inside an open album, `albumId` is that album's id; otherwise it is `null`.",
      ],
    },
  ],
  props: {
    PhotoGalleryBlock: [
      { name: "brandName", type: "string", default: '"Gallery"', description: "Shown in the compact mobile header." },
      { name: "brandMark", type: "ReactNode", description: "Replaces the default `flower` shape mark." },
      { name: "initialPhotos", type: "GalleryPhoto[]", default: "12 sample photos", description: "Initial photos in the library." },
      { name: "initialAlbums", type: "GalleryAlbum[]", default: "3 sample albums", description: "Initial album definitions." },
      { name: "defaultSection", type: '"library" | "favorites" | "albums" | "archive"', default: '"library"', description: "Starting sidebar section." },
      { name: "defaultDensity", type: '"comfortable" | "compact"', default: '"comfortable"', description: "Starting grid layout." },
      { name: "defaultSort", type: '"newest" | "oldest" | "title" | "favorites"', default: '"newest"', description: "Starting sort order." },
      { name: "onUpload", type: "(files: File[], albumId: string | null) => void | Promise<void>", description: "Called with accepted image files. Throw an `Error` to show an upload alert." },
      { name: "onToggleFavorite", type: "(ids: string[], favorite: boolean) => void", description: "Called when favorite state changes on one or more photos." },
      { name: "onAlbumsChange", type: "(albums: GalleryAlbum[]) => void", description: "Called with the full updated album array after create, rename or delete." },
      { name: "onAssignAlbum", type: '(photoIds: string[], albumId: string, action: "add" | "remove") => void', description: "Called when photos are added to or removed from an album." },
      { name: "onUpdatePhoto", type: '(id: string, patch: Partial<Pick<GalleryPhoto, "caption" | "tags">>) => void', description: "Called when a photo caption or tag list is edited in the viewer." },
      { name: "onArchive", type: "(ids: string[], archived: boolean) => void", description: "Called when photos are archived or restored." },
      { name: "onDelete", type: "(ids: string[]) => void | Promise<void>", description: "Called after permanent delete confirmation." },
      { name: "onDownload", type: "(photos: GalleryPhoto[]) => void", description: "Called when downloading one or more photos." },
      className,
    ],
    GalleryPhoto: [
      { name: "id / title / alt", type: "string", description: "Unique id, display title and image alt text." },
      { name: "src", type: "string", description: "Optional image URL. Falls back to `scene` when missing or broken." },
      { name: "scene", type: "ArtworkScene", description: "Optional fallback SVG scene name, such as `\"coastal-dusk\"` or `\"alpine-ridge\"`." },
      { name: "aspect", type: '"landscape" | "portrait" | "wide" | "square"', description: "Aspect ratio used inside the fullscreen viewer." },
      { name: "capturedAt", type: "string", description: "ISO capture date (`YYYY-MM-DD`)." },
      { name: "collection", type: "string", description: "Optional heading used to group chronological library spreads." },
      { name: "location / camera / exposure / dimensions / fileSize", type: "string", description: "Metadata shown in the viewer details drawer. `exposure` splits on `\" · \"` into Aperture, Shutter and ISO when it has 3 parts." },
      { name: "tags / albumIds", type: "string[]", description: "Filter tags and assigned album ids." },
      { name: "favorite / archived", type: "boolean", description: "Optional library flags." },
      { name: "caption", type: "string", description: "Optional editable caption shown in the viewer details drawer." },
    ],
    GalleryAlbum: [
      { name: "id / title", type: "string", description: "Unique album id and display name." },
      { name: "description", type: "string", description: "Optional short text shown on the album card and detail banner." },
    ],
  },
  accessibility: [
    "The fullscreen viewer supports keyboard shortcuts outside text inputs: `ArrowLeft` and `ArrowRight` step, `Space` toggles slideshow, `+` and `-` zoom, `0` resets zoom and rotation, `R` rotates, `I` toggles details and `F` toggles favorite.",
    "Pressing `Escape` clears active multi-selection when no overlay is open.",
    "Upload errors render with `role=\"alert\"`, and action feedback renders with `role=\"status\"`.",
    "The multi-selection bar uses `role=\"toolbar\"`, and permanent deletion requires confirmation in an `AlertDialog`.",
    "With reduced motion enabled, opening a slideshow does not auto-advance until the user presses Play.",
  ],
  notes: [
    "Give the block a height such as `h-dvh`; it measures its own width with `ResizeObserver` to collapse or expand the navigation rail.",
    "The 12 sample photos load external URLs from Unsplash and fall back to built-in SVG scenes when offline.",
    "The sidebar storage meter hardcodes a `2 GB` quota, clamps the bar to at least `4%`, and sums archived photo sizes too.",
    "The Memories carousel hardcodes a `Best of 2026` highlight and matches `\"Field Studies\"` by checking `collection` text.",
    "Uploaded photos receive placeholder metadata (`\"Local Upload\"`, `\"Uploaded image\"`, tag `\"Landscapes\"`) and local blob URLs that are revoked on unmount.",
    "Permanent deletion awaits `onDelete` without a `try/catch`, so handle rejected deletes yourself.",
    "`initialPhotos` and `initialAlbums` are read once on mount. Updating them later does not reset local state.",
  ],
};
