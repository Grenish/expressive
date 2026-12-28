"use client";

import * as React from "react";
import { ArrowsClockwiseIcon, ArrowsOutIcon, DiceFiveIcon, FileTsxIcon, FileCssIcon, FileMdIcon, MinusIcon, SquaresFourIcon } from "@phosphor-icons/react/ssr";
import { Button } from "@/registry/components/button";
import { CommandPalette, type Command, type CommandGroup } from "@/registry/components/command-palette";
import { Shape } from "@/registry/components/shape";
import { Shortcut } from "@/registry/lib/shortcut";
import { type MaterialShapeName, shapeLabels, shapeNames } from "@/registry/tokens/material-shapes";
import { Icon } from "@/components/icons";

const colors = {
  primary: "text-primary",
  secondary: "text-secondary",
  tertiary: "text-tertiary",
  error: "text-error",
};
type Color = keyof typeof colors;

/** Everything you can do to a shape, from the keyboard: nested pages, and commands that keep the palette open. */
function Studio() {
  const [shape, setShape] = React.useState<MaterialShapeName>("flower");
  const [color, setColor] = React.useState<Color>("primary");
  const [scale, setScale] = React.useState(1);
  const [turns, setTurns] = React.useState(0);

  const groups: CommandGroup[] = [
    {
      label: "Shape",
      items: [
        {
          value: "shape",
          label: "Change shape",
          icon: <SquaresFourIcon weight="bold" />,
          keywords: ["morph"],
          placeholder: "Which shape?",
          items: shapeNames.map((name) => ({
            value: `shape-${name}`,
            label: shapeLabels[name],
            icon: <Shape name={name} />,
            trailing: name === shape && <Icon name="check" />,
            onSelect: () => setShape(name),
          })),
        },
        {
          value: "color",
          label: "Change color",
          icon: <Icon name="palette" />,
          keywords: ["theme", "tint"],
          placeholder: "Which color?",
          items: (Object.keys(colors) as Color[]).map((name) => ({
            value: `color-${name}`,
            label: name[0]!.toUpperCase() + name.slice(1),
            icon: <Shape name="circle" className={colors[name]} />,
            trailing: name === color && <Icon name="check" />,
            onSelect: () => setColor(name),
          })),
        },
        {
          value: "surprise",
          label: "Surprise me",
          icon: <DiceFiveIcon weight="bold" />,
          keywords: ["random"],
          keepOpen: true,
          onSelect: () => {
            const others = shapeNames.filter((name) => name !== shape);
            setShape(others[Math.floor(Math.random() * others.length)]!);
          },
        },
      ],
    },
    {
      label: "Transform",
      items: [
        { value: "spin", label: "Spin", icon: <ArrowsClockwiseIcon weight="bold" />, keywords: ["rotate"], keepOpen: true, onSelect: () => setTurns(turns + 1) },
        { value: "bigger", label: "Make it bigger", icon: <ArrowsOutIcon weight="bold" />, keywords: ["scale", "grow"], keepOpen: true, disabled: scale >= 1.4, onSelect: () => setScale(scale + 0.2) },
        { value: "smaller", label: "Make it smaller", icon: <MinusIcon weight="bold" />, keywords: ["scale", "shrink"], keepOpen: true, disabled: scale <= 0.6, onSelect: () => setScale(scale - 0.2) },
        {
          value: "reset",
          label: "Start over",
          icon: <Icon name="undo" />,
          onSelect: () => {
            setShape("flower");
            setColor("primary");
            setScale(1);
            setTurns(0);
          },
        },
      ],
    },
  ];

  return (
    <div className="flex flex-col items-center gap-6">
      <div className="flex size-48 items-center justify-center">
        <Shape
          name={shape}
          label={`${shapeLabels[shape]} shape`}
          className={`size-32 transition-[transform,color] spring-spatial-slow ${colors[color]}`}
          style={{ transform: `rotate(${turns * 180}deg) scale(${scale})` }}
        />
      </div>
      <CommandPalette
        label="Shape commands"
        items={groups}
        shortcut="mod+j"
        trigger={
          <Button variant="tonal" className="pointer-fine:pe-3">
            Edit the shape
            <Shortcut keys="mod+j" className="h-6 text-label-medium text-inherit pointer-coarse:hidden" />
          </Button>
        }
      />
    </div>
  );
}

const files: Command[] = [
  ["button.tsx", "src/components"], ["checkout.tsx", "src/pages"], ["chart.tsx", "src/components"], ["globals.css", "src/styles"], ["README.md", ""], ["use-theme.tsx", "src/hooks"], ["pricing.tsx", "src/pages"], ["CHANGELOG.md", ""],
].map(([name, folder]) => ({
  value: `${folder}/${name}`,
  label: name!,
  supportingText: folder || "Project root",
  keywords: [folder!],
  icon: name!.endsWith(".css") ? <FileCssIcon weight="bold" /> : name!.endsWith(".md") ? <FileMdIcon weight="bold" /> : <FileTsxIcon weight="bold" />,
}));

/** The same palette as a quick switcher: a flat list with a second line. */
function Files() {
  const [file, setFile] = React.useState("button.tsx");
  return (
    <CommandPalette
      label="Go to file"
      placeholder="Go to file"
      shortcut={null}
      items={files.map((item) => ({ ...item, onSelect: () => setFile(item.label) }))}
      labels={{ run: "Open" }}
      emptyText="No file by that name"
      trigger={
        <Button variant="outlined" aria-label={`Go to file. Open now: ${file}`}>
          <Icon name="document" />
          {file}
        </Button>
      }
    />
  );
}

export function CommandPaletteDemo() {
  return (
    <div className="flex w-full max-w-xl flex-col items-center gap-10">
      <Studio />
      <div className="flex flex-col items-center gap-3">
        <Files />
        <p className="text-center text-body-medium text-pretty text-on-surface-variant">
          Try “heart”, or “mib” for “Make it bigger”. In your app it opens with ⌘K; this page keeps that for its own search.
        </p>
      </div>
    </div>
  );
}
