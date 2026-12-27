"use client";

import * as React from "react";
import { Button } from "@/registry/components/button";
import { FileUpload, type UploadFunction } from "@/registry/components/file-upload";

/** There is no server behind this page, so this only takes its time. */
const pretend: UploadFunction = (file, { onProgress, signal }) =>
  new Promise((resolve, reject) => {
    const failing = file.name.startsWith("train") && !tried.has(file);
    tried.add(file);
    let progress = 0;
    const timer = setInterval(() => {
      progress += 0.02 + Math.random() * 0.05;
      if (failing && progress > 0.55) {
        clearInterval(timer);
        reject(new Error("The connection was lost"));
      } else if (progress >= 1) {
        clearInterval(timer);
        resolve(undefined);
      } else onProgress(progress);
    }, 110);
    signal.addEventListener("abort", () => clearInterval(timer));
  });
const tried = new WeakSet<File>();

/** A small painting, so there is something to upload. */
function paint(name: string, [sky, glow, sun, far, near]: string[], height: number): Promise<File> {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 480;
  const pen = canvas.getContext("2d")!;
  const air = pen.createLinearGradient(0, 0, 0, 380);
  air.addColorStop(0, sky!);
  air.addColorStop(1, glow!);
  pen.fillStyle = air;
  pen.fillRect(0, 0, 480, 480);
  pen.fillStyle = sun!;
  pen.beginPath();
  pen.arc(330, height, 58, 0, 7);
  pen.fill();
  const hills = (color: string, top: number, size: number, phase: number) => {
    pen.fillStyle = color;
    pen.beginPath();
    pen.moveTo(0, 480);
    for (let x = 0; x <= 480; x += 4) pen.lineTo(x, top + size * Math.sin(x / 74 + phase) + size * 0.5 * Math.sin(x / 31 + phase * 2));
    pen.lineTo(480, 480);
    pen.fill();
  };
  hills(far!, 300, 26, 0.6);
  hills(near!, 372, 20, 2.4);
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(new File([blob!], name, { type: "image/png" }))));
}
const photos = [
  ["morning-over-the-lake.png", ["#8fb8de", "#f6d9c4", "#fff3da", "#6c8fae", "#2f4f6b"], 170],
  ["last-light.png", ["#463a78", "#f28f79", "#ffd6a1", "#7a4a86", "#2c2350"], 236],
  ["green-valley.png", ["#a8dcd0", "#eef6d8", "#ffffff", "#5fa98a", "#1f5c4b"], 130],
  ["moonrise.png", ["#101935", "#3e5c94", "#e9eefc", "#26375f", "#0b1228"], 120],
] as const;

/** Hands files to the drop zone the way a person would. */
function choose(zone: HTMLElement | null, files: File[]) {
  const input = zone?.querySelector<HTMLInputElement>("input[type=file]");
  if (!input) return;
  const transfer = new DataTransfer();
  for (const file of files) transfer.items.add(file);
  input.files = transfer.files;
  input.dispatchEvent(new Event("change", { bubbles: true }));
}
const sample = (name: string, type: string, size: number) => new File([new Uint8Array(size)], name, { type });

export function FileUploadDemo() {
  const list = React.useRef<HTMLDivElement>(null);
  const grid = React.useRef<HTMLDivElement>(null);
  return (
    <div className="grid w-full max-w-3xl items-start gap-x-6 gap-y-8 md:grid-cols-2">
      <section className="flex flex-col gap-3">
        <Title action="Use sample files" onAction={async () => choose(list.current, [sample("travel-insurance-2027-signed.pdf", "application/pdf", 2_400_000), await paint(...sampleOf(1)), sample("train-tickets.pdf", "application/pdf", 640_000)])}>
          For your claim
        </Title>
        <FileUpload ref={list} label="Documents" description="PDF or pictures, up to 10 MB" accept="image/*,.pdf" multiple maxSize={10e6} maxFiles={6} upload={pretend} />
      </section>
      <section className="flex flex-col gap-3">
        <Title action="Use sample photos" onAction={async () => choose(grid.current, await Promise.all(photos.map((_, i) => paint(...sampleOf(i)))))}>
          Shared album
        </Title>
        <FileUpload ref={grid} label="Photos" description="JPG, PNG or WebP" accept="image/*" multiple layout="grid" upload={pretend} />
      </section>
    </div>
  );
}

const sampleOf = (index: number): [string, string[], number] => {
  const [name, colors, height] = photos[index]!;
  return [name, [...colors], height];
};

function Title({ children, action, onAction }: { children: React.ReactNode; action: string; onAction: () => void }) {
  return (
    <div className="flex items-center justify-between gap-2 ps-2">
      <h3 className="text-title-medium">{children}</h3>
      <Button size="xs" variant="text" onClick={onAction}>
        {action}
      </Button>
    </div>
  );
}
