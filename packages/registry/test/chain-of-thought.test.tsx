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
  it("keeps open results and sources when switching layouts", async () => {
    const { container, rerender } = render(<ChainOfThought steps={[search]} motion="none" />);
    const root = container.querySelector('[data-slot="chain-of-thought"]');
    expect(root).toHaveAttribute("data-variant", "timeline");
    await userEvent.click(screen.getByRole("button", { name: /Searched docs/ }));
    for (const variant of ["compact", "cards", "focus", "timeline"] as const) {
      rerender(<ChainOfThought variant={variant} steps={[search]} motion="none" />);
      expect(root).toHaveAttribute("data-variant", variant);
      expect(screen.getByText("Query for audio playback")).toBeVisible();
      expect(screen.getByRole("link", { name: "Source: Voice orb" })).toHaveAttribute("href", "/voice");
      expect(screen.queryByRole("button", { name: /Show all/ })).toBeNull();
    }
  });

  it("keeps parallel work and retries in focus and lets readers review all steps", async () => {
    const failed = { id: "save", label: "Save", status: "error" } as const;
    const next = { id: "next", label: "Check audio", status: "running" } as const;
    const retry = vi.fn();
    const { rerender } = render(<ChainOfThought variant="focus" steps={[search, check, next, failed]} onRetry={retry} />);
    const rows = screen.getAllByRole("listitem");
    expect(rows[0]).toHaveClass("hidden");
    for (const row of rows.slice(1)) expect(row).not.toHaveClass("hidden");
    await userEvent.click(screen.getByRole("button", { name: "Retry Save" }));
    expect(retry).toHaveBeenCalledWith(failed);
    const toggle = screen.getByRole("button", { name: "Show all 4 steps" });
    expect(toggle).toHaveAttribute("aria-controls", screen.getByRole("list").id);
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(rows[0]).not.toHaveClass("hidden");
    await userEvent.click(screen.getByRole("button", { name: /Searched docs/ }));
    rerender(<ChainOfThought variant="focus" steps={[search, check, next]} />);
    expect(screen.getByText("Query for audio playback")).toBeVisible();
    await userEvent.click(screen.getByRole("button", { name: "Show fewer steps" }));
    expect(rows[0]).toHaveClass("hidden");
    expect(toggle).toHaveAttribute("aria-expanded", "false");
  });

  it("focuses the first queued step and then the final result", () => {
    const queued = { ...check, status: "queued" } as const;
    const last = { ...queued, id: "last", label: "Save" };
    const { rerender } = render(<ChainOfThought variant="focus" steps={[search, queued, last]} />);
    const rows = screen.getAllByRole("listitem");
    expect(rows[0]).toHaveClass("hidden");
    expect(rows[1]).not.toHaveClass("hidden");
    expect(rows[2]).toHaveClass("hidden");
    rerender(<ChainOfThought variant="focus" steps={[search, { ...queued, status: "done" }, { ...last, status: "done" }]} />);
    expect(rows[1]).toHaveClass("hidden");
    expect(rows[2]).not.toHaveClass("hidden");
    expect(screen.getByRole("button", { name: "Show all 3 steps" })).toBeInTheDocument();
  });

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

  it("keeps the active label and accurate progress available when folded", () => {
    const later = { id: "later", label: "Save results", status: "queued" } as const;
    const { rerender } = render(<ChainOfThought steps={[search, check, later]} defaultOpen={false} />);
    const header = screen.getByRole("button", { name: /Activity/ });
    expect(header).toHaveTextContent("1 of 3 done");
    expect(header).toHaveAccessibleDescription("Checking playback");
    rerender(<ChainOfThought steps={[{ ...search, status: "error" }, check, { ...later, status: "running" }]} />);
    expect(header).toHaveTextContent("0 of 3 done · 1 failed");
    expect(screen.getByRole("status")).toHaveTextContent("Checking playback and 1 more running, 1 failed");
    rerender(<ChainOfThought steps={[later]} />);
    expect(screen.getByRole("status")).toHaveTextContent("1 queued");
    expect(header).toHaveTextContent("0 of 1 done");
  });

  it("retries just the failed row and clears its action when the host restarts it", async () => {
    const retry = vi.fn();
    const failed = { ...check, status: "error" } as const;
    const { rerender } = render(<ChainOfThought steps={[search, failed]} onRetry={retry} />);
    await userEvent.click(screen.getByRole("button", { name: "Retry Checking playback" }));
    expect(retry).toHaveBeenCalledExactlyOnceWith(failed);
    rerender(<ChainOfThought steps={[search, check]} onRetry={retry} />);
    expect(screen.queryByRole("button", { name: /Retry/ })).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent("Checking playback");
  });

  it("deduplicates references per step and keeps a long source list folded until requested", async () => {
    const sources = [1, 2, 3, 4, 4, 5].map((n) => ({ title: "Doc " + n, href: "/docs/" + n }));
    render(<ChainOfThought steps={[{ ...search, sources }]} />);
    expect(screen.getAllByRole("link")).toHaveLength(3);
    const toggle = screen.getByRole("button", { name: "Show 2 more sources" });
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getAllByRole("link")).toHaveLength(5);
    expect(screen.getByRole("link", { name: "Source: Doc 4" })).toHaveFocus();
    await userEvent.click(screen.getByRole("button", { name: "Show fewer sources" }));
    expect(screen.getAllByRole("link")).toHaveLength(3);
  });
});
