"use client";

import { Button } from "@/registry/components/button";
import { Card } from "@/registry/components/card";
import { Switch } from "@/registry/components/switch";
import { Tab, Tabs, TabsList } from "@/registry/components/tabs";
import { MotionAdapterContext } from "@/registry/lib/use-motion";
import { type MotionScheme, isSoftScheme, springs } from "@/registry/tokens/motion";
import { springDuration } from "@/registry/lib/spring";
import { engines, usePlayground } from "@/lib/playground";

const schemes: MotionScheme[] = ["expressive", "standard", "tactile", "fluid", "gooey"];

/** The same controls under every motion scheme, to try by hand. */
export function SchemeCompare() {
  const { state } = usePlayground();
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {schemes.map((scheme) => {
        const { fast, slow } = springs[scheme].spatial;
        // Fluid and gooey need a velocity-aware engine; use Motion here if CSS is selected.
        const engine = isSoftScheme(scheme) && state.engine === "css" ? engines.motion : engines[state.engine];
        return (
          <MotionAdapterContext key={scheme} value={engine}>
            <Card variant="outlined" shape="extra-large" motion={scheme} className="gap-5 p-5 last:odd:sm:col-span-2">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-title-medium">{scheme}</span>
                <span className="text-body-small text-on-surface-variant">
                  settles in {springDuration(fast)}–{springDuration(slow)} ms
                </span>
              </div>
              <Tabs defaultValue="day">
                <TabsList variant="segmented" aria-label={`Range, ${scheme} motion`} className="w-full">
                  <Tab value="day">Day</Tab>
                  <Tab value="week">Week</Tab>
                  <Tab value="month">Month</Tab>
                </TabsList>
              </Tabs>
              <div className="flex items-center justify-between gap-3">
                <Button>Press me</Button>
                <label className="flex items-center gap-3 text-label-large">
                  Notify
                  <Switch defaultChecked />
                </label>
              </div>
            </Card>
          </MotionAdapterContext>
        );
      })}
    </div>
  );
}
