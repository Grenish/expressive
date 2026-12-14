import { act, render, screen } from "@testing-library/react";
import axe from "axe-core";
import { Loading, loadingSequence } from "@/registry/components/loading";
import { CircularProgress, LinearProgress } from "@/registry/components/progress";
import { shapePaths } from "@/registry/tokens/material-shapes";

async function expectNoAxeViolations(container: Element) {
  const result = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
  expect(result.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
}

describe("Loading", () => {
  it("every variant is a named progressbar with no a11y violations", async () => {
    const variants = ["circular", "wavy", "morph", "shape", "dots", "pulse"] as const;
    const { container } = render(
      <>
        {variants.map((variant) => (
          <Loading key={variant} variant={variant} />
        ))}
      </>,
    );
    const bars = screen.getAllByRole("progressbar", { name: "Loading" });
    expect(bars).toHaveLength(variants.length);
    for (const bar of bars) expect(bar).not.toHaveAttribute("aria-valuenow");
    await expectNoAxeViolations(container);
  });

  it("uses the visible label as its name", () => {
    render(<Loading variant="wavy" label="Fetching messages" labelPosition="bottom" />);
    expect(screen.getByRole("progressbar", { name: "Fetching messages" })).toBeInTheDocument();
    expect(screen.getByText("Fetching messages")).toBeVisible();
  });

  it("is determinate with a value", () => {
    render(<Loading variant="circular" value={42} aria-label="Upload" />);
    const bar = screen.getByRole("progressbar", { name: "Upload" });
    expect(bar).toHaveAttribute("aria-valuenow", "42");
    expect(bar).toHaveAttribute("aria-valuemax", "100");
  });

  it.each(["circular", "wavy"] as const)("keeps %s progress and the visible ring in range", (variant) => {
    const { rerender } = render(<Loading variant={variant} value={-8} />);
    const bar = screen.getByRole("progressbar");
    expect(bar).toHaveAttribute("aria-valuenow", "0");
    expect(bar.querySelector("g > :last-child")).toHaveAttribute("opacity", "0");
    rerender(<Loading variant={variant} value={120} />);
    expect(bar).toHaveAttribute("aria-valuenow", "100");
    expect(bar.querySelector("g > :first-child")).toHaveAttribute("opacity", "0");
    rerender(<Loading variant={variant} value={NaN} />);
    expect(bar).not.toHaveAttribute("aria-valuenow");
  });

  it("handles empty and shortened morph sequences", () => {
    vi.useFakeTimers();
    try {
      const { container, rerender } = render(<Loading variant="morph" shapes={[]} />);
      const path = () => container.querySelector("path")?.getAttribute("d");
      expect(path()).toBe(shapePaths[loadingSequence[0]!]);
      act(() => vi.advanceTimersByTime(650));
      rerender(<Loading variant="morph" shapes={["heart"]} />);
      expect(path()).toBe(shapePaths.heart);
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps the wave while progress is unknown and hides the empty arc when complete", () => {
    render(
      <>
        <LinearProgress value={null} wavy aria-label="Sync" />
        <CircularProgress value={100} aria-label="Upload" />
      </>,
    );
    const linear = screen.getByRole("progressbar", { name: "Sync" });
    expect(linear.querySelector("span > span:last-child")).toHaveStyle({ maskRepeat: "repeat-x" });
    const circular = screen.getByRole("progressbar", { name: "Upload" });
    expect(circular.querySelector("circle")).toHaveAttribute("opacity", "0");
  });

  it("morph steps through the Compose loading sequence every 650ms", () => {
    vi.useFakeTimers();
    const { container } = render(<Loading variant="morph" contained />);
    const d = () => container.querySelector('[data-slot="shape"] path')!.getAttribute("d");
    expect(d()).toBe(shapePaths[loadingSequence[0]!]);
    act(() => vi.advanceTimersByTime(650));
    expect(d()).toBe(shapePaths[loadingSequence[1]!]);
    act(() => vi.advanceTimersByTime(650 * 6));
    expect(d()).toBe(shapePaths[loadingSequence[0]!]); // wraps around
    expect(container.querySelector('[data-slot="loading"]')).toHaveAttribute("data-contained");
    vi.useRealTimers();
  });

  it("shape variant uses the chosen shape", () => {
    const { container } = render(<Loading variant="shape" shape="heart" />);
    expect(container.querySelector('[data-slot="shape"] path')).toHaveAttribute("d", shapePaths.heart);
  });
});
