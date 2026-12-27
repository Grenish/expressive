"use client";

import * as React from "react";
import { CameraIcon, CheckIcon, MagnifyingGlassIcon, PlugsIcon, TrayIcon, WarningIcon } from "@phosphor-icons/react/ssr";
import { Button } from "@/registry/components/button";
import { ConnectedButton, ConnectedButtonGroup } from "@/registry/components/button-group";
import { EmptyState, type EmptyStateScene } from "@/registry/components/empty-state";
import { TextField } from "@/registry/components/text-field";

const scenes: Record<EmptyStateScene, { icon: React.ReactNode; name: string; title: string; description: string; actions: React.ReactNode }> = {
  nothing: { icon: <TrayIcon />, name: "New", title: "No trips yet", description: "Plan your first one, and your tickets, stays and notes will all be here.", actions: <Button>Plan a trip</Button> },
  search: { icon: <MagnifyingGlassIcon />, name: "Search", title: "Nothing called “Lisbno”", description: "Check the spelling, or look through everything you saved.", actions: <Button variant="tonal">Show all trips</Button> },
  error: { icon: <WarningIcon />, name: "Error", title: "Your trips didn’t load", description: "Something went wrong on our side. Your plans are safe.", actions: <Button>Try again</Button> },
  offline: { icon: <PlugsIcon />, name: "Offline", title: "You’re offline", description: "Trips you opened lately are still here. The rest comes back with your connection.", actions: <Button variant="tonal">Open saved trips</Button> },
  done: { icon: <CheckIcon />, name: "Done", title: "All packed", description: "Everything on your list is checked off. Have a good flight!", actions: <Button variant="text">Look at the list</Button> },
};
const names = Object.keys(scenes) as EmptyStateScene[];

const spices = ["Allspice", "Caraway", "Cardamom", "Cinnamon", "Clove", "Coriander", "Cumin", "Fennel", "Ginger", "Nutmeg", "Paprika", "Saffron", "Star anise", "Turmeric"];

export function EmptyStateDemo() {
  const [scene, setScene] = React.useState<EmptyStateScene>("nothing");
  const [query, setQuery] = React.useState("wasabi");
  const { title, description, actions } = scenes[scene];
  const found = spices.filter((spice) => spice.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 4);
  return (
    <div className="flex w-full max-w-2xl flex-col gap-4">
      <div className="flex flex-col items-center gap-2 rounded-shape-extra-large bg-surface-container-low px-4 pt-6 pb-4">
        <ConnectedButtonGroup aria-label="Scene" value={[scene]} onValueChange={(next) => next[0] && setScene(next[0] as EmptyStateScene)}>
          {names.map((name) => (
            <ConnectedButton key={name} value={name} aria-label={scenes[name].name} className="max-sm:px-3.5">
              {scenes[name].icon}
              <span className="max-sm:hidden">{scenes[name].name}</span>
            </ConnectedButton>
          ))}
        </ConnectedButtonGroup>
        <EmptyState scene={scene} title={title} description={description} size="lg" className="min-h-108 justify-center">
          {actions}
        </EmptyState>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-2 rounded-shape-extra-large bg-surface-container-low p-4">
          <TextField label="Find a spice" value={query} onChange={(event) => setQuery(event.target.value)} />
          <div className={`flex min-h-36 flex-1 flex-col ${found.length ? "" : "justify-center"}`}>
            {found.length ? (
              <ul className="flex flex-col self-stretch">
                {found.map((spice) => (
                  <li key={spice} className="px-4 py-1.5 text-body-large">
                    {spice}
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState size="sm" scene="search" title="Not on this shelf" description="Try “ginger” or “star”." announce />
            )}
          </div>
        </div>
        <EmptyState icon={<CameraIcon />} title="Add the first photo" description="Your own icon can take the place of the face." className="justify-center rounded-shape-extra-large bg-surface-container-low">
          <Button size="sm" variant="tonal">
            Choose a photo
          </Button>
        </EmptyState>
      </div>
    </div>
  );
}
