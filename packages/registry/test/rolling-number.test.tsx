import axe from "axe-core";
import { act, render, screen, waitFor } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { RollingNumber } from "@/registry/components/rolling-number";

const root = (container: Element) => container.querySelector<HTMLElement>("[data-slot=rolling-number]")!;
/** What is drawn, without the plain number for screen readers and without the rolling columns. */
const drawn = (container: Element) => [...container.querySelectorAll("[data-cell]:not([data-leaving])")].map((cell) => cell.firstElementChild!.textContent).join("");
const plain = (container: Element) => container.querySelector(".sr-only")!.textContent;
const settle = (container: Element) => waitFor(() => expect(root(container)).not.toHaveAttribute("data-rolling"), { timeout: 4000 });

describe("RollingNumber", () => {
  it("prints the formatted number, also on the server", async () => {
    const usd = <RollingNumber value={1234.5} locale="en-US" format={{ style: "currency", currency: "USD" }} />;
    expect(renderToString(usd)).toContain("$1,234.50");
    const { container } = render(usd);
    expect(plain(container)).toBe("$1,234.50");
    expect(drawn(container)).toBe("$1,234.50");
    expect((await axe.run(container, { rules: { "color-contrast": { enabled: false } } })).violations).toEqual([]);
  });

  it.each([
    ["de-DE", { style: "currency", currency: "EUR" } as const, -1234.5],
    ["fr-FR", { style: "percent", maximumFractionDigits: 1 } as const, 0.425],
    ["ar-EG", undefined, 9876.5],
    ["en-IN", { style: "unit", unit: "kilometer" } as const, 1234567],
    ["en-US", { notation: "compact" } as const, 1200],
    ["en-US", { style: "currency", currency: "USD", currencySign: "accounting" } as const, -5],
  ])("draws every place in %s", (locale, format, value) => {
    const { container } = render(<RollingNumber value={value} locale={locale} format={format} />);
    // Bidi marks aside, which have no place of their own on screen.
    const strip = (text: string) => text.replace(/[\u200e\u200f\u061c]/g, "");
    expect(strip(drawn(container))).toBe(strip(new Intl.NumberFormat(locale, format).format(value)));
  });

  it("rolls to a new value, tells the new one at once and lands on plain text", async () => {
    const { container, rerender } = render(<RollingNumber value={998} locale="en-US" />);
    rerender(<RollingNumber value={1002} locale="en-US" />);
    expect(root(container)).toHaveAttribute("data-rolling", "up");
    expect(plain(container)).toBe("1,002");
    await settle(container);
    expect(drawn(container)).toBe("1,002");
    rerender(<RollingNumber value={7} locale="en-US" />);
    expect(root(container)).toHaveAttribute("data-rolling", "down");
    expect(container.querySelectorAll("[data-leaving]").length).toBeGreaterThan(0);
    await settle(container);
    expect(container.querySelectorAll("[data-cell]")).toHaveLength(1);
    expect(drawn(container)).toBe("7");
  });

  it("changes course on the way", async () => {
    const { container, rerender } = render(<RollingNumber value={10} locale="en-US" />);
    rerender(<RollingNumber value={250} locale="en-US" />);
    await act(() => new Promise((done) => setTimeout(done, 60)));
    rerender(<RollingNumber value={12} locale="en-US" />);
    await settle(container);
    expect(drawn(container)).toBe("12");
  });

  it("doesn't roll with motion off, or into another currency", () => {
    const { container, rerender } = render(<RollingNumber value={1} motion="none" locale="en-US" />);
    rerender(<RollingNumber value={25} motion="none" locale="en-US" />);
    expect(root(container)).not.toHaveAttribute("data-rolling");
    expect(drawn(container)).toBe("25");
    rerender(<RollingNumber value={30} locale="en-US" format={{ style: "currency", currency: "USD" }} />);
    expect(root(container)).not.toHaveAttribute("data-rolling");
    expect(drawn(container)).toBe("$30.00");
  });

  it("rolls up from startFrom, with the real number there from the start", async () => {
    const { container } = render(<RollingNumber value={480} startFrom={0} locale="en-US" />);
    expect(screen.getByText("480", { selector: ".sr-only" })).toBeInTheDocument();
    await settle(container);
    expect(drawn(container)).toBe("480");
  });
});
