"use client";

import * as React from "react";
import { HouseIcon, PackageIcon, StorefrontIcon, TruckIcon } from "@phosphor-icons/react/ssr";
import { Button } from "@/registry/components/button";
import { Stepper } from "@/registry/components/stepper";
import { TextField } from "@/registry/components/text-field";

const order = [
  { label: "Ordered", description: "Monday, 9:12", icon: <StorefrontIcon weight="bold" /> },
  { label: "Packed", description: "Monday, 16:40", icon: <PackageIcon weight="bold" /> },
  { label: "On its way", description: "Left Rotterdam this morning", icon: <TruckIcon weight="bold" />, busy: true },
  { label: "Delivered", description: "Tomorrow before noon", icon: <HouseIcon weight="bold" /> },
];

export function StepperDemo() {
  const [step, setStep] = React.useState(0);
  const [email, setEmail] = React.useState("");
  const [tried, setTried] = React.useState(false);
  const form = React.useRef<HTMLDivElement>(null);
  const missing = tried && !/.@.+\../.test(email);
  const done = step === 3;

  const next = () => {
    if (step === 0 && !/.@.+\../.test(email)) {
      setTried(true);
      form.current?.querySelector<HTMLElement>("input[type=email]")?.focus();
      return;
    }
    setStep(step + 1);
  };

  return (
    <div className="flex w-full max-w-3xl flex-col gap-4">
      <div ref={form} className="flex flex-col gap-6 rounded-shape-extra-large bg-surface-container-low p-6">
        <Stepper
          label="Book a table"
          value={step}
          onValueChange={setStep}
          steps={[
            {
              label: "You",
              error: missing,
              content: (
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField label="Name" autoComplete="off" />
                  <TextField label="Email" type="email" autoComplete="off" value={email} onChange={(event) => setEmail(event.target.value)} invalid={missing} errorText="We need this to confirm your table" />
                </div>
              ),
            },
            {
              label: "Your evening",
              content: (
                <div className="grid gap-4 sm:grid-cols-3">
                  <TextField label="Day" defaultValue="Friday" />
                  <TextField label="Time" defaultValue="19:30" />
                  <TextField label="Guests" defaultValue="4" />
                </div>
              ),
            },
            { label: "Wishes", optional: true, content: <TextField label="Allergies, birthdays, a quiet corner…" multiline rows={3} /> },
          ]}
        />
        {done && <p className="animate-fade-in text-center text-title-medium">Your table is booked. See you on Friday!</p>}
        <div className="flex justify-between gap-2">
          <Button variant="text" disabled={step === 0} onClick={() => setStep(done ? 0 : step - 1)}>
            {done ? "Start over" : "Back"}
          </Button>
          {!done && <Button onClick={next}>{step === 2 ? "Book" : "Next"}</Button>}
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-shape-extra-large bg-surface-container-low p-5">
          <Stepper label="Your order" orientation="vertical" steps={order} value={2} />
        </div>
        <VerticalSetup />
      </div>
    </div>
  );
}

/** The content opens under its own label. */
function VerticalSetup() {
  const [step, setStep] = React.useState(0);
  const next = (
    <Button size="sm" variant="tonal" onClick={() => setStep(step + 1)}>
      Done
    </Button>
  );
  const part = (text: string) => (
    <div className="flex flex-col items-start gap-3">
      <p className="text-body-medium text-on-surface-variant">{text}</p>
      {next}
    </div>
  );
  return (
    <div className="flex flex-col rounded-shape-extra-large bg-surface-container-low p-5">
      <Stepper
        label="Set up your speaker"
        orientation="vertical"
        value={step}
        onValueChange={setStep}
        steps={[
          { label: "Plug it in", content: part("The light on top starts to glow after a few seconds.") },
          { label: "Join your Wi-Fi", content: part("Hold your phone close, and it takes over your network.") },
          { label: "Find its place", content: part("Play something and walk around. It listens to the room and tunes itself.") },
        ]}
      />
      {step === 3 && (
        <Button size="sm" variant="text" className="ms-13 animate-fade-in self-start" onClick={() => setStep(0)}>
          Set up another
        </Button>
      )}
    </div>
  );
}
