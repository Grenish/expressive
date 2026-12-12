import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { ChainOfThought, type ChainOfThoughtStep } from "@/registry/components/chain-of-thought";

const search: ChainOfThoughtStep = {
  id: "search",
  kind: "search",
  label: "Searched docs",
  summary: "One result",
  detail: "Query for audio playback",
  sources: [{ href: "/voice", title: "Voice orb", excerpt: "Play local audio." }],
  durationMs: 750,
};
const check: ChainOfThoughtStep = { id: "check", kind: "tool", label: "Checking playback", status: "running" };

describe("ChainOfThought", () => {
  it("renders nothing until the first event and announces progress without repeating streamed results", () => {
    const { container, rerender } = render(<ChainOfThought steps={[]} />);
    expect(container).toBeEmptyDOMElement();
    rerender(<ChainOfThought steps={[search, check]} />);
    expect(screen.getByRole("status")).toHaveTextContent("Checking playback");
    const list = screen.getByRole("list", { name: "Activity" });
    expect(list).toHaveAttribute("aria-busy", "true");
    expect(within(list).getAllByRole("listitem")).toHaveLength(2);
    rerender(<ChainOfThought steps={[search, { ...check, summary: "Streaming result" }]} />);
    expect(screen.getByRole("status")).toHaveTextContent(/^Checking playback$/);
    rerender(<ChainOfThought steps={[search, { ...check, status: "done" }]} durationMs={62300} />);
    expect(list).not.toHaveAttribute("aria-busy");
    expect(screen.getByRole("status")).toHaveTextContent("2 steps complete");
    expect(screen.getByRole("button", { name: /Activity/ })).toHaveTextContent("2 steps · 1m 2s");
  });

  it("keeps details with their event through reordering, collapsing and streaming", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<ChainOfThought steps={[search]} motion="none" />);
    const header = screen.getByRole("button", { name: /Activity/ });
    const row = screen.getByRole("button", { name: /Searched docs/ });
    expect(row).toHaveTextContent("750ms");
    expect(screen.queryByText("Query for audio playback")).not.toBeInTheDocument();
    await user.tab();
    expect(header).toHaveFocus();
    await user.tab();
    expect(row).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(row).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Query for audio playback")).toBeVisible();
    rerender(<ChainOfThought steps={[check, search]} motion="none" />);
    expect(row).toHaveAttribute("aria-expanded", "true");
    await user.click(header);
    rerender(<ChainOfThought steps={[{ ...check, status: "done" }, search]} motion="none" />);
    expect(header).toHaveAttribute("aria-expanded", "false");
    await user.keyboard(" ");
    expect(header).toHaveAttribute("aria-expanded", "true");
    expect(row).toHaveAttribute("aria-expanded", "true");
  });

  it("supports controlled visibility, linked sources and non-interactive rows", async () => {
    const onOpenChange = vi.fn();
    const { rerender } = render(<ChainOfThought steps={[search, check]} open={false} onOpenChange={onOpenChange} />);
    const header = screen.getByRole("button", { name: /Activity/ });
    await userEvent.click(header);
    expect(onOpenChange).toHaveBeenCalledWith(true, expect.anything());
    expect(header).toHaveAttribute("aria-expanded", "false");
    rerender(<ChainOfThought steps={[search, check]} open onOpenChange={onOpenChange} />);
    expect(screen.queryByRole("button", { name: /Checking playback/ })).toBeNull();
    expect(screen.getByRole("link", { name: "Source: Voice orb" })).toHaveAttribute("href", "/voice");
    expect(screen.getByText("One result")).toBeVisible();
  });

  it("keeps failures visible in the collapsed header and allows recovery in a detail panel", async () => {
    const retry = vi.fn();
    const failed: ChainOfThoughtStep = {
      ...check, status: "error", detail: <button onClick={retry}>Retry</button>,
    };
    const { container } = render(<ChainOfThought title="Research" steps={[search, failed]} defaultOpen={false} />);
    const header = screen.getByRole("button", { name: /Research/ });
    expect(header).toHaveTextContent("1 failed");
    expect(header).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(header);
    await userEvent.click(screen.getByRole("button", { name: /Checking playback Failed/ }));
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(retry).toHaveBeenCalledOnce();
    const result = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
    expect(result.violations.map((v) => v.id)).toEqual([]);
  });
});
