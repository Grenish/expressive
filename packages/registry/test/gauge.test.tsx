import axe from "axe-core";
import { act, render, screen } from "@testing-library/react";
import { Gauge } from "../src/components/gauge";

const zones = [
  { from: 0, color: "error", label: "Low" },
  { from: 20, color: "primary", label: "Fine" },
] as const;

const part = (name: string) => document.querySelector(`[data-slot="gauge-${name}"]`)!;
/** Where a path starts, relative to the center of the 240-wide dial. */
const startOf = (element: Element) => {
  const [x, y] = element.getAttribute("d")!.match(/-?[\d.]+/g)!.map(Number);
  return { x: x! - 120, y: y! - 120 };
};

/** Drive requestAnimationFrame by hand, one 16ms frame at a time. */
function fakeFrames() {
  let now = 0;
  let queue = new Map<number, FrameRequestCallback>();
  let id = 0;
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => (queue.set(++id, callback), id));
  vi.stubGlobal("cancelAnimationFrame", (key: number) => queue.delete(key));
  return {
    run(frames: number) {
      for (let i = 0; i < frames; i++) {
        now += 16;
        const due = queue;
        queue = new Map();
        act(() => due.forEach((callback) => callback(now)));
      }
    },
    pending: () => queue.size,
  };
}

describe("Gauge", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("is a meter named by its label, with the value and unit read out", async () => {
    const { container } = render(<Gauge label="Download" value={354} max={1000} unit="Mbps" locale="en-US" />);
    const meter = screen.getByRole("meter", { name: "Download" });
    expect(meter).toHaveAttribute("aria-valuenow", "354");
    expect(meter).toHaveAttribute("aria-valuemin", "0");
    expect(meter).toHaveAttribute("aria-valuemax", "1000");
    expect(meter).toHaveAttribute("aria-valuetext", "354 Mbps");
    expect(meter).not.toHaveAttribute("aria-busy");
    const results = await axe.run(container, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
    expect(results.violations.map((v) => v.id)).toEqual([]);
  });

  it("takes an aria-label when there is no visible label", () => {
    render(<Gauge aria-label="Fuel" value={10} />);
    expect(screen.getByRole("meter", { name: "Fuel" })).toBeInTheDocument();
  });

  it("shows and reads out the zone the value is in", () => {
    const { rerender } = render(<Gauge label="Battery" value={64} unit="%" zones={zones} motion="none" />);
    expect(screen.getByRole("meter")).toHaveAttribute("aria-valuetext", "64 %, Fine");
    expect(screen.getByText("Fine")).toBeInTheDocument();
    rerender(<Gauge label="Battery" value={19} unit="%" zones={zones} motion="none" />);
    expect(screen.getByRole("meter")).toHaveAttribute("aria-valuetext", "19 %, Low");
    expect(screen.queryByText("Fine")).not.toBeInTheDocument();
  });

  it("points the needle across the scale, whatever its range", () => {
    const { rerender } = render(<Gauge label="Outside" value={-20} min={-20} max={40} motion="none" />);
    expect(startOf(part("needle")).x).toBeLessThan(-40);
    rerender(<Gauge label="Outside" value={10} min={-20} max={40} motion="none" />);
    expect(startOf(part("needle")).x).toBeCloseTo(0);
    expect(startOf(part("needle")).y).toBeLessThan(-60);
    rerender(<Gauge label="Outside" value={40} min={-20} max={40} motion="none" />);
    expect(startOf(part("needle")).x).toBeGreaterThan(40);
  });

  it("keeps the true number past the end of the scale, with the needle at the stop", () => {
    const { rerender } = render(<Gauge label="Speed" value={1000} max={1000} unit="Mbps" locale="en-US" motion="none" />);
    const stop = part("needle").getAttribute("d");
    rerender(<Gauge label="Speed" value={1204} max={1000} unit="Mbps" locale="en-US" motion="none" />);
    expect(part("needle").getAttribute("d")).toBe(stop);
    expect(screen.getByText("1,204")).toBeInTheDocument();
    expect(screen.getByRole("meter")).toHaveAttribute("aria-valuetext", "1,204 Mbps");
    expect(screen.getByRole("meter")).toHaveAttribute("aria-valuenow", "1000");
  });

  it("draws valid paths for a missing value or an empty range", () => {
    const { container, rerender } = render(<Gauge label="Load" value={NaN} motion="none" />);
    expect(container.innerHTML).not.toContain("NaN");
    rerender(<Gauge label="Load" value={5} min={5} max={5} motion="none" />);
    expect(container.innerHTML).not.toContain("NaN");
  });

  it("formats the number", () => {
    render(<Gauge label="Budget" value={0.425} max={1} format={{ style: "percent", maximumFractionDigits: 1 }} locale="en-US" />);
    expect(screen.getByText("42.5%")).toBeInTheDocument();
  });

  it("sweeps to a new value, while assistive tech has it at once", () => {
    const frames = fakeFrames();
    const { rerender } = render(<Gauge label="Speed" value={0} locale="en-US" />);
    frames.run(2);
    expect(frames.pending()).toBe(0); // at rest, nothing runs

    rerender(<Gauge label="Speed" value={80} locale="en-US" />);
    expect(screen.getByRole("meter")).toHaveAttribute("aria-valuenow", "80");
    frames.run(8);
    const midway = Number(part("dial").textContent);
    expect(midway).toBeGreaterThan(0);
    expect(midway).toBeLessThan(80);
    frames.run(120);
    expect(part("dial")).toHaveTextContent(/^80$/);
    expect(frames.pending()).toBe(0);
  });

  it("never shows a number beyond the scale, or -0, on the way", () => {
    const frames = fakeFrames();
    const { rerender } = render(<Gauge label="Load" value={0} locale="en-US" />);
    const seen = new Set<string>();
    for (const value of [100, 0]) {
      rerender(<Gauge label="Load" value={value} locale="en-US" />);
      for (let i = 0; i < 120; i++) {
        frames.run(1);
        seen.add(part("dial").textContent!);
      }
    }
    expect(seen).not.toContain("-0");
    for (const text of seen) {
      expect(Number(text)).toBeGreaterThanOrEqual(0);
      expect(Number(text)).toBeLessThanOrEqual(100);
    }
  });

  it("runs a wave along the arc while active, then settles back to a plain arc", () => {
    const frames = fakeFrames();
    const { rerender } = render(<Gauge label="Speed" value={50} active />);
    expect(screen.getByRole("meter")).toHaveAttribute("aria-busy", "true");
    const first = part("indicator").getAttribute("d");
    frames.run(10);
    expect(part("indicator").getAttribute("d")).not.toBe(first);
    expect(frames.pending()).toBe(1);

    rerender(<Gauge label="Speed" value={50} />);
    frames.run(120);
    expect(part("indicator").getAttribute("d")).toMatch(/^M [^L]+ A /);
    expect(frames.pending()).toBe(0);
  });

  it("jumps to the value with reduced motion", () => {
    const frames = fakeFrames();
    vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
    const { rerender } = render(<Gauge label="Speed" value={0} active />);
    rerender(<Gauge label="Speed" value={80} active />);
    expect(part("dial")).toHaveTextContent(/^80$/);
    expect(frames.pending()).toBe(0);
  });

  it("rounds its height, so the server and the browser agree on it", () => {
    const { container } = render(<Gauge label="Load" value={50} />);
    expect(container.querySelector("svg")!.getAttribute("viewBox")).toMatch(/^0 0 240 \d+(\.\d{1,2})?$/);
  });

  it("hides the tick marks with no divisions", () => {
    const { container, rerender } = render(<Gauge label="Load" value={50} />);
    const paths = container.querySelectorAll("svg g path").length;
    expect(paths).toBeGreaterThan(0);
    rerender(<Gauge label="Load" value={50} divisions={0} />);
    expect(container.querySelectorAll("svg g path")).toHaveLength(0);
  });
});
