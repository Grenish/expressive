"use client";

import * as React from "react";
import { BatteryChargingIcon, CloudSunIcon, CpuIcon, EngineIcon, WifiHighIcon } from "@phosphor-icons/react/ssr";
import { Button } from "@/registry/components/button";
import { ConnectedButton, ConnectedButtonGroup } from "@/registry/components/button-group";
import { Gauge, type GaugeZone } from "@/registry/components/gauge";
import { Slider } from "@/registry/components/slider";
import { Switch } from "@/registry/components/switch";
import { Icon } from "@/components/icons";

/* One component, five kinds of reading. Every number here is made up. */

const row = "flex flex-wrap items-start justify-center gap-x-8 gap-y-6";

/** Two readings that arrive one after the other, many times a second. */
function Network() {
  const [test, setTest] = React.useState({ step: "done", down: 354, up: 558 });

  React.useEffect(() => {
    if (test.step === "done") return;
    const key = test.step as "down" | "up";
    const goal = key === "down" ? 320 + Math.random() * 540 : 180 + Math.random() * 480;
    let sample = 0;
    const id = setInterval(() => {
      sample += 1;
      const ramp = 1 - Math.exp(-sample / 6);
      const noise = (Math.random() - 0.5) * 0.22 * (1 - sample / 40);
      const reading = Math.round(goal * ramp * (1 + noise));
      setTest((t) => ({ ...t, [key]: reading, step: sample < 32 ? key : key === "down" ? "up" : "done" }));
    }, 110);
    return () => clearInterval(id);
  }, [test.step]);

  const running = test.step !== "done";
  return (
    <>
      <div className={row}>
        <Gauge label="Download" value={test.down} max={1000} unit="Mbps" active={test.step === "down"} />
        <Gauge label="Upload" value={test.up} max={1000} unit="Mbps" active={test.step === "up"} />
      </div>
      <Button variant="tonal" icon={<Icon name="redo" />} disabled={running} onClick={() => setTest({ step: "down", down: 0, up: 0 })}>
        {running ? "Testing…" : "Run again"}
      </Button>
      <span role="status" className="sr-only">
        {running ? "Testing" : `Download ${test.down} Mbps, upload ${test.up} Mbps`}
      </span>
    </>
  );
}

const charge: GaugeZone[] = [
  { from: 0, color: "error", label: "Plug in soon" },
  { from: 20, color: "primary", label: "Good to go" },
];

/** A half dial with a warning zone. */
function Battery() {
  const [level, setLevel] = React.useState(64);
  const [charging, setCharging] = React.useState(true);

  React.useEffect(() => {
    if (!charging) return;
    const id = setInterval(() => setLevel((l) => Math.min(100, l + 1)), 1200);
    return () => clearInterval(id);
  }, [charging]);

  return (
    <>
      <Gauge size="lg" sweep={180} label="Phone" value={level} unit="%" zones={charge} active={charging && level < 100} shape="cookie-9" />
      <div className="flex w-full max-w-xs flex-col gap-3 text-label-large">
        <Slider value={level} onValueChange={(next) => setLevel(next as number)} thumbLabels={["Battery level"]} />
        <label className="flex items-center justify-between gap-3">
          Charging <Switch checked={charging} onCheckedChange={setCharging} />
        </label>
      </div>
    </>
  );
}

const IDLE = 0.9;
const redline: GaugeZone[] = [{ from: 6.5, color: "error", label: "Redline" }];

/** A redline, decimals, and a needle that chases your finger. */
function Engine() {
  const [rpm, setRpm] = React.useState(IDLE);
  const [held, setHeld] = React.useState(false);
  const resting = !held && rpm === IDLE;

  React.useEffect(() => {
    if (resting) return;
    const id = setInterval(() => {
      setRpm((now) => {
        const next = now + (held ? (7.8 - now) * 0.09 : (IDLE - now) * 0.12);
        return !held && next - IDLE < 0.02 ? IDLE : next;
      });
    }, 50);
    return () => clearInterval(id);
  }, [held, resting]);

  const hold = (event: React.KeyboardEvent) => {
    if (event.key === " " || event.key === "Enter") setHeld(true);
  };
  return (
    <>
      <Gauge
        size="lg"
        label="Engine"
        value={rpm}
        max={8}
        divisions={8}
        subdivisions={4}
        unit="× 1000 rpm"
        format={{ minimumFractionDigits: 1, maximumFractionDigits: 1 }}
        zones={redline}
        shape="sunny"
        active={held}
      />
      <Button
        icon={<Icon name="bolt" />}
        className="touch-none"
        onPointerDown={() => setHeld(true)}
        onPointerUp={() => setHeld(false)}
        onPointerLeave={() => setHeld(false)}
        onPointerCancel={() => setHeld(false)}
        onKeyDown={hold}
        onKeyUp={() => setHeld(false)}
        onBlur={() => setHeld(false)}
      >
        Hold to rev
      </Button>
    </>
  );
}

const climate: GaugeZone[] = [
  { from: -20, color: "primary", label: "Freezing" },
  { from: 1, color: "primary", label: "Mild" },
  { from: 28, color: "error", label: "Hot" },
];

/** A scale that starts below zero. */
function Weather() {
  const [degrees, setDegrees] = React.useState(18);
  return (
    <>
      <Gauge size="lg" sweep={220} label="Outside" value={degrees} min={-20} max={40} divisions={6} unit="°C" zones={climate} shape="flower" />
      <div className="w-full max-w-xs">
        <Slider value={degrees} min={-20} max={40} onValueChange={(next) => setDegrees(next as number)} thumbLabels={["Temperature"]} />
      </div>
    </>
  );
}

const load: GaugeZone[] = [{ from: 80, color: "error", label: "High" }];

/** Small dials side by side, for a dashboard. */
function Server() {
  const [usage, setUsage] = React.useState({ cpu: 42, memory: 68 });
  React.useEffect(() => {
    const drift = (now: number, by: number) => Math.round(Math.min(97, Math.max(12, now + (Math.random() - 0.5) * by)));
    const id = setInterval(() => setUsage((u) => ({ cpu: drift(u.cpu, 60), memory: drift(u.memory, 14) })), 1400);
    return () => clearInterval(id);
  }, []);
  return (
    <div className={row}>
      <Gauge size="sm" label="CPU" value={usage.cpu} unit="%" zones={load} />
      <Gauge size="sm" label="Memory" value={usage.memory} unit="%" zones={load} />
      <Gauge size="sm" label="Disk" value={86} unit="%" zones={load} />
    </div>
  );
}

const readings = [
  { value: "network", label: "Network", icon: <WifiHighIcon weight="bold" />, Example: Network },
  { value: "battery", label: "Battery", icon: <BatteryChargingIcon weight="bold" />, Example: Battery },
  { value: "engine", label: "Engine", icon: <EngineIcon weight="bold" />, Example: Engine },
  { value: "weather", label: "Weather", icon: <CloudSunIcon weight="bold" />, Example: Weather },
  { value: "server", label: "Server", icon: <CpuIcon weight="bold" />, Example: Server },
];

export function GaugeDemo() {
  const [current, setCurrent] = React.useState("network");
  const { Example } = readings.find((reading) => reading.value === current)!;
  return (
    <div className="@container mx-auto flex w-full max-w-2xl flex-col items-center gap-8">
      <ConnectedButtonGroup value={[current]} onValueChange={([next]) => next && setCurrent(next)} aria-label="Reading">
        {readings.map(({ value, label, icon }) => (
          <ConnectedButton key={value} value={value} aria-label={label}>
            {icon}
            <span className="hidden @lg:inline">{label}</span>
          </ConnectedButton>
        ))}
      </ConnectedButtonGroup>
      <div className="flex min-h-98 w-full flex-col items-center justify-center gap-6">
        <Example key={current} />
      </div>
    </div>
  );
}
