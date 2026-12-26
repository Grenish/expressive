"use client";

import * as React from "react";
import { Loading } from "@/registry/components/loading";
import { Button } from "@/registry/components/button";
import { FileTree, type FileTreeNode } from "@/registry/components/file-tree";
import { cn } from "@/registry/lib/utils";
import { CopyButton } from "@/components/copy-button";
import { Icon } from "@/components/icons";
import type { blockEntry } from "@/lib/block-files";

export type BlockEntry = ReturnType<typeof blockEntry>;

interface Source {
  code: string;
  html: string;
}

// Compact the common install prefixes, while keeping full paths for selection.
function fileNodes(files: BlockEntry["files"]) {
  const roots: FileTreeNode[] = [];
  const folders = new Map<string, FileTreeNode[]>();
  for (const path of Object.keys(files)) {
    const parts = path.split("/");
    const name = parts.pop()!;
    if (parts[1] === "expressive") parts.splice(0, 2, parts.slice(0, 2).join("/"));
    let nodes = roots;
    let id = "";
    for (const part of parts) {
      id = id ? `${id}/${part}` : part;
      let children = folders.get(id);
      if (!children) {
        children = [];
        folders.set(id, children);
        nodes.push({ id, name: part, children });
      }
      nodes = children;
    }
    nodes.push({ id: path, name, trailing: path === "page.tsx" ? "Usage" : undefined });
  }
  for (const children of folders.values()) {
    children.sort((a, b) => Number(!!b.children) - Number(!!a.children) || a.name.localeCompare(b.name));
  }
  return roots;
}

function SourcePane({ block, source, path, wrap }: { block: string; source: string; path: string; wrap: boolean }) {
  const [file, setFile] = React.useState<Source | null>(null);
  const [failed, setFailed] = React.useState(false);
  const [attempt, setAttempt] = React.useState(0);

  React.useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(`/blocks/source/${source}`, { signal: controller.signal });
        if (!response.ok) throw new Error("Failed to load source");
        const result: Source = await response.json();
        if (!controller.signal.aborted) setFile(result);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }
    void load();
    return () => controller.abort();
  }, [source, attempt]);

  if (!file) {
    return (
      <div
        role="status"
        className="flex flex-1 flex-col items-center justify-center gap-3 text-body-medium text-on-surface-variant"
      >
        {failed ? (
          <>
            Couldn’t load {path.split("/").pop()}.
            <Button
              size="xs"
              variant="tonal"
              onClick={() => {
                setFailed(false);
                setAttempt(attempt + 1);
              }}
            >
              Try again
            </Button>
          </>
        ) : (
          <Loading variant="morph" size={44} label="Loading source…" labelPosition="bottom" />
        )}
      </div>
    );
  }

  return (
    <>
      <CopyButton value={file.code} label={`Copy ${path}`} source={{ block, file: path }} className="absolute end-3 top-2" />
      <div
        tabIndex={0}
        role="region"
        aria-label={`Source for ${path}`}
        className={cn(
          "block-source focus-ring min-h-0 flex-1 overflow-auto overscroll-contain py-4 font-mono text-[13px] leading-6",
          wrap && "[&_pre]:whitespace-pre-wrap [&_pre]:[overflow-wrap:anywhere]",
        )}
        dangerouslySetInnerHTML={{ __html: file.html }}
      />
    </>
  );
}

export function BlockCode({
  block,
  path,
  onPathChange,
  full = false,
}: {
  block: BlockEntry;
  path: string;
  onPathChange: (path: string) => void;
  full?: boolean;
}) {
  const items = React.useMemo(() => fileNodes(block.files), [block.files]);
  const [showFiles, setShowFiles] = React.useState(false);
  const [wrap, setWrap] = React.useState(
    () => typeof window !== "undefined" && window.matchMedia("(width < 48rem)").matches,
  );
  const toggle = React.useRef<HTMLButtonElement>(null);
  const tree = React.useRef<HTMLDivElement>(null);
  const treeId = React.useId();

  // A narrow screen uses the same tree as a full-width picker. Reset that
  // state when the side-by-side layout takes over, including on rotation.
  React.useEffect(() => {
    const desktop = window.matchMedia("(width >= 48rem)");
    const reset = () => setShowFiles(false);
    desktop.addEventListener("change", reset);
    return () => desktop.removeEventListener("change", reset);
  }, []);

  function closeFiles() {
    setShowFiles(false);
    requestAnimationFrame(() => toggle.current?.focus({ preventScroll: true }));
  }

  return (
    <div
      data-md-skip=""
      data-slot="block-code"
      className={cn(
        "relative grid min-h-80 min-w-0 grid-cols-[minmax(0,1fr)] bg-surface-container-lowest text-on-surface md:grid-cols-[17rem_minmax(0,1fr)]",
        full ? "flex-1" : "h-[min(75dvh,44rem)]",
      )}
    >
      <div
        id={treeId}
        className={cn(
          "absolute inset-0 z-10 min-h-0 flex-col border-outline-variant/60 bg-surface-container-low md:static md:flex md:border-e",
          showFiles ? "flex" : "hidden",
        )}
        onKeyDown={(event) => {
          if (showFiles && event.key === "Escape") closeFiles();
        }}
      >
        <div className="flex h-12 shrink-0 items-center gap-2 border-b border-outline-variant/60 px-4 text-title-small">
          <Icon name="folder" className="size-4 text-primary" />
          Files
          <span className="text-label-medium text-on-surface-variant">{Object.keys(block.files).length}</span>
          <Button
            className="ms-auto md:hidden"
            size="icon-xs"
            variant="standard"
            aria-label="Close files"
            onClick={closeFiles}
          >
            <Icon name="close" />
          </Button>
        </div>
        <FileTree
          ref={tree}
          aria-label={`${block.title} files`}
          items={items}
          defaultExpandedIds={[
            "components/expressive",
            "components/expressive/blocks",
            "app",
            ...["lib/expressive", "lib/expressive/adapters", "lib/expressive/tokens"].filter((dir) =>
              path.startsWith(dir + "/"),
            ),
          ]}
          selectedId={path}
          onSelectedIdChange={(id, node) => {
            if (!node.children) onPathChange(id);
          }}
          onFileOpen={() => {
            if (showFiles) closeFiles();
          }}
          className="min-h-0 flex-1 overscroll-contain p-2"
        />
      </div>

      <div className="relative flex min-h-0 min-w-0 flex-col" inert={showFiles}>
        <div className="flex h-12 shrink-0 items-center gap-2 border-b border-outline-variant/60 ps-3 pe-12 text-on-surface-variant">
          <Button
            ref={toggle}
            size="xs"
            variant="tonal"
            className="md:hidden"
            aria-expanded={showFiles}
            aria-controls={treeId}
            icon={<Icon name="folder" />}
            onClick={() => {
              setShowFiles(true);
              requestAnimationFrame(() => tree.current?.focus());
            }}
          >
            Files
          </Button>
          <Icon name="code" className="hidden size-4 shrink-0 text-primary md:block" />
          <span title={path} className="flex min-w-0 flex-1 font-mono text-xs">
            <span className="hidden truncate md:block">{path.slice(0, path.lastIndexOf("/") + 1)}</span>
            <span className="min-w-0 truncate font-semibold text-on-surface">{path.split("/").pop()}</span>
          </span>
          <Button
            size="icon-xs"
            variant={wrap ? "tonal" : "standard"}
            aria-label="Wrap lines"
            title="Wrap lines"
            aria-pressed={wrap}
            onClick={() => setWrap(!wrap)}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.8"
              aria-hidden="true"
            >
              <path d="M4 6h16M4 11h13a3.5 3.5 0 0 1 0 7h-5m3-3-3 3 3 3M4 18h4" />
            </svg>
          </Button>
        </div>
        <SourcePane key={path} block={block.slug} source={block.files[path]!} path={path} wrap={wrap} />
      </div>
    </div>
  );
}
