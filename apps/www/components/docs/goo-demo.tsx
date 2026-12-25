"use client";

import * as React from "react";
import { FabMenu, FabMenuItem } from "@/registry/components/fab-menu";
import { NavigationBar, NavigationBarItem } from "@/registry/components/navigation-bar";
import { Tab, Tabs, TabsList, type TabsVariant } from "@/registry/components/tabs";
import { MotionAdapterContext } from "@/registry/lib/use-motion";
import { Icon } from "@/components/icons";
import { engines, usePlayground } from "@/lib/playground";

const tabs: { variant: TabsVariant; labels: string[] }[] = [
  { variant: "floating", labels: ["Overview", "Activity", "Files", "Members", "Settings"] },
  { variant: "pill", labels: ["All", "Unread", "Mentions", "Archived"] },
  { variant: "primary", labels: ["Songs", "Albums", "Artists"] },
];

const places = [
  { icon: "home", label: "Home" },
  { icon: "search", label: "Search" },
  { icon: "notifications", label: "Updates" },
  { icon: "person", label: "Profile" },
] as const;

/** Every component whose shapes stick together in the gooey scheme, to play with. */
export function GooDemo() {
  const { state } = usePlayground();
  const [place, setPlace] = React.useState<string>("Home");
  return (
    // Gooey needs a velocity-aware engine; use Motion here if CSS is selected.
    <MotionAdapterContext value={state.engine === "css" ? engines.motion : engines[state.engine]}>
      <div data-motion="gooey" className="flex flex-col gap-8 rounded-shape-extra-large border border-outline-variant bg-surface p-4 sm:p-6">
        {tabs.map(({ variant, labels }) => (
          <Tabs key={variant} defaultValue={labels[0]} className="flex min-w-0">
            <TabsList variant={variant} scrollable={variant !== "primary"} aria-label={`${variant} tabs, gooey motion`} className={variant === "primary" ? "w-full" : undefined}>
              {labels.map((label) => (
                <Tab key={label} value={label}>
                  {label}
                </Tab>
              ))}
            </TabsList>
          </Tabs>
        ))}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <NavigationBar variant="floating" labels="none" aria-label="Gooey navigation" className="mx-0">
            {places.map(({ icon, label }) => (
              <NavigationBarItem
                key={label}
                icon={<Icon name={icon} />}
                label={label}
                active={place === label}
                render={<button type="button" onClick={() => setPlace(label)} />}
              />
            ))}
          </NavigationBar>
          <FabMenu icon={<Icon name="add" />} aria-label="Create" className="ms-auto">
            <FabMenuItem icon={<Icon name="chat" />}>Message</FabMenuItem>
            <FabMenuItem icon={<Icon name="event" />}>Event</FabMenuItem>
            <FabMenuItem icon={<Icon name="image" />}>Photo</FabMenuItem>
            <FabMenuItem icon={<Icon name="edit" />}>Note</FabMenuItem>
          </FabMenu>
        </div>
      </div>
    </MotionAdapterContext>
  );
}
