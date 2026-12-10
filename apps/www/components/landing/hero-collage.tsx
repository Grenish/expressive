"use client";

import * as React from "react";
import { Button } from "@/registry/components/button";
import { ConnectedButton, ConnectedButtonGroup } from "@/registry/components/button-group";
import { Fab } from "@/registry/components/fab";
import { Loading } from "@/registry/components/loading";
import { Shape } from "@/registry/components/shape";
import { Slider } from "@/registry/components/slider";
import type { MaterialShapeName } from "@/registry/tokens/material-shapes";
import { cn } from "@/registry/lib/utils";
import { Icon } from "@/components/icons";
import { spec } from "@/components/landing/tokens";

/*
 * The hero's art: Material shapes, each holding a live component. Point at
 * (or tab into) a tile and its shape morphs on the spatial spring. Every color
 * is a role, so the whole collage follows the seed. Two tiles across on phones,
 * three on tablets, a loose cluster beside the headline on large screens.
 */

function Tile({
  rest,
  active,
  label,
  fill,
  ink,
  className,
  children,
}: {
  rest: MaterialShapeName;
  active: MaterialShapeName;
  label: string;
  /** Text color of the shape fill. */
  fill: string;
  /** Text color of the label on top of it. */
  ink: string;
  className?: string;
  children: React.ReactNode;
}) {
  const [name, setName] = React.useState(rest);
  return (
    <div
      className={cn("relative grid aspect-square place-items-center sm:col-span-2", className)}
      onPointerEnter={() => setName(active)}
      onPointerLeave={() => setName(rest)}
      onFocusCapture={() => setName(active)}
      onBlurCapture={() => setName(rest)}
    >
      <Shape name={name} className={cn("absolute inset-0 size-full", fill)} />
      <div className={cn("relative flex flex-col items-center gap-3", ink)}>
        <span className={cn(spec, "opacity-75")}>{label}</span>
        {children}
      </div>
    </div>
  );
}

export function HeroCollage() {
  const [range, setRange] = React.useState("week");
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-6 sm:gap-4 lg:relative lg:block lg:h-[32rem] xl:h-[34rem]">
      <Tile
        rest="cookie-4"
        active="cookie-9"
        label="fab"
        fill="text-primary-container" ink="text-on-primary-container"
        className="lg:absolute lg:top-0 lg:left-0 lg:w-[15rem] xl:w-[17rem]"
      >
        <Fab color="primary" size="medium" icon={<Icon name="edit" />} aria-label="Compose" />
      </Tile>
      <Tile
        rest="soft-burst"
        active="flower"
        label="loading"
        fill="text-tertiary-container" ink="text-on-tertiary-container"
        className="lg:absolute lg:top-2 lg:right-[4%] lg:w-[11rem] xl:w-[12.5rem]"
      >
        <Loading variant="morph" size={56} aria-label="Loading" />
      </Tile>
      <Tile
        rest="pill"
        active="oval"
        label="slider"
        fill="text-surface-container-highest" ink="text-on-surface-variant"
        className="col-span-2 mx-auto w-full max-w-[13rem] max-lg:order-last sm:max-w-none lg:absolute lg:top-[28%] lg:left-[35%] lg:mx-0 lg:w-[14rem] lg:max-w-none xl:w-[16rem]"
      >
        <Slider defaultValue={62} thumbLabels={["Volume"]} className="w-36 sm:w-44" />
      </Tile>
      <Tile
        rest="clover-4"
        active="clover-8"
        label="button"
        fill="text-primary" ink="text-on-primary"
        className="lg:absolute lg:bottom-0 lg:left-[3%] lg:w-[13rem] xl:w-[14.5rem]"
      >
        <Button variant="tonal" size="md">
          Press me
        </Button>
      </Tile>
      <Tile
        rest="arch"
        active="gem"
        label="button group"
        fill="text-secondary-container" ink="text-on-secondary-container"
        className="sm:max-lg:col-start-2 lg:absolute lg:right-0 lg:bottom-0 lg:w-[12.5rem] xl:w-[14.5rem]"
      >
        <ConnectedButtonGroup value={[range]} onValueChange={(next) => next[0] && setRange(next[0] as string)} size="xs">
          <ConnectedButton value="day" className="max-sm:px-2.5">Day</ConnectedButton>
          <ConnectedButton value="week" className="max-sm:px-2.5">Week</ConnectedButton>
          <ConnectedButton value="month" className="max-sm:px-2.5">Month</ConnectedButton>
        </ConnectedButtonGroup>
      </Tile>
    </div>
  );
}
