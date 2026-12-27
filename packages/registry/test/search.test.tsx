import * as React from "react";
import axe from "axe-core";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Search } from "@/registry/components/search";
import { matchRanges, rank } from "@/registry/lib/search-match";
import { Shortcut } from "@/registry/lib/shortcut";

async function expectNoAxeViolations(container: Element) {
  const result = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
  expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(", ")}`)).toEqual([]);
}

const items = [
  { value: "tiles", label: "Tiles for the café", keywords: ["priya"] },
  { value: "risotto", label: "Lemon risotto" },
  { value: "rice", label: "Rice pudding" },
  { value: "off", label: "Rice cooker", disabled: true },
];
const labels = (query: string) => (rank(items, query) as typeof items).map(({ value }) => value);
const options = () => screen.queryAllByRole("option").map((item) => item.textContent);

describe("matching", () => {
  it("ignores accents, case and word order, and knows initials", () => {
    expect(labels("CAFE tiles")).toEqual(["tiles"]);
    expect(labels("lr")).toEqual(["risotto"]);
    expect(labels("ri")).toEqual(["rice", "off", "risotto"]);
    expect(labels("rice tiles")).toEqual([]);
  });

  it("finds keywords from the start of a word only", () => {
    expect(labels("pri")).toEqual(["tiles"]);
    expect(labels("iya")).toEqual([]);
  });

  it("moves groups up with their best match and drops empty ones", () => {
    const groups = [{ label: "A", items: [items[1]!] }, { label: "B", items: [items[2]!] }, { label: "C", items: [items[0]!] }];
    expect((rank(groups, "ri") as typeof groups).map(({ label }) => label)).toEqual(["B", "A"]);
  });

  it("marks the letters as they're written in the label", () => {
    const marked = (label: string, query: string) => matchRanges(label, query).map(([from, to]) => label.slice(from, to));
    expect(marked("Tiles for the café", "cafe ti")).toEqual(["Ti", "café"]);
    expect(marked("Make it bigger", "mib")).toEqual(["M", "i", "b"]);
    // One letter that folds into two keeps the places after it right.
    expect(marked("Straße ﬁnal", "final")).toEqual([]);
    expect(marked("İstanbul park", "park")).toEqual(["park"]);
  });
});

describe("Search", () => {
  it("shows suggestions, then matches, and picks with the keyboard", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    const { container } = render(<Search label="Search recipes" items={items} suggestions={[items[1]!]} onSelect={onSelect} />);
    const input = screen.getByRole("combobox", { name: "Search recipes" });
    expect(screen.getByRole("search")).toContainElement(input);
    await user.click(input);
    await waitFor(() => expect(options()).toEqual(["Lemon risotto"]));
    await user.type(input, "ri");
    await waitFor(() => expect(options()).toEqual(["Rice pudding", "Rice cooker", "Lemon risotto"]));
    await expectNoAxeViolations(container);
    await user.keyboard("{ArrowDown}{Enter}");
    expect(onSelect).toHaveBeenCalledWith(items[2]);
    expect(input).toHaveValue("Rice pudding");
    await waitFor(() => expect(options()).toEqual([]));
    await user.click(screen.getByRole("button", { name: "Clear search" }));
    expect(input).toHaveValue("");
    expect(input).toHaveFocus();
  });

  it("searches on Enter when no row is highlighted, and opens the best match with autoHighlight", async () => {
    const user = userEvent.setup();
    const [onSearch, onSelect] = [vi.fn(), vi.fn()];
    const { rerender } = render(<Search label="Search" items={items} onSearch={onSearch} onSelect={onSelect} />);
    const input = screen.getByRole("combobox");
    await user.type(input, "ri{Enter}");
    expect(onSearch).toHaveBeenCalledWith("ri");
    expect(onSelect).not.toHaveBeenCalled();
    rerender(<Search label="Search" items={items} onSearch={onSearch} onSelect={onSelect} autoHighlight />);
    await user.clear(input);
    await user.type(input, "lemon");
    await waitFor(() => expect(screen.getByRole("option")).toHaveAttribute("data-highlighted"));
    await user.keyboard("{Enter}");
    expect(onSelect).toHaveBeenCalledWith(items[1]);
    expect(onSearch).toHaveBeenCalledTimes(1);
  });

  it("makes rows with an address links and leaves the text alone", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn((event: React.MouseEvent) => event.preventDefault());
    render(<Search label="Search" items={[{ value: "motion", label: "Motion", href: "/docs/motion", onSelect }]} />);
    const input = screen.getByRole("combobox");
    await user.type(input, "mo");
    const row = await screen.findByRole("option");
    expect(row).toHaveAttribute("href", "/docs/motion");
    await user.click(row);
    expect(onSelect).toHaveBeenCalledOnce();
    expect(input).toHaveValue("mo");
  });

  it("leaves matching to the server, and says when it's loading or empty", async () => {
    const user = userEvent.setup();
    const props = { label: "Search", filter: false, defaultValue: "zzz" };
    const { rerender } = render(<Search {...props} items={[]} loading />);
    await user.click(screen.getByRole("combobox"));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Searching…"));
    rerender(<Search {...props} items={[]} />);
    expect(screen.getByRole("status")).toHaveTextContent("No results");
    rerender(<Search {...props} items={[items[1]!]} />);
    await waitFor(() => expect(options()).toEqual(["Lemon risotto"]));
  });

  it("stays closed while there is nothing to show", async () => {
    const user = userEvent.setup();
    render(<Search label="Search" />);
    await user.click(screen.getByRole("combobox"));
    expect(screen.getByRole("combobox")).toHaveAttribute("aria-expanded", "false");
  });

  it("focuses from anywhere with its shortcut, but not while someone is typing", async () => {
    const user = userEvent.setup();
    render(<><Search label="Search" items={items} shortcut="/" /><input aria-label="Other" /></>);
    await user.click(screen.getByRole("textbox", { name: "Other" }));
    await user.keyboard("a/b");
    expect(screen.getByRole("textbox", { name: "Other" })).toHaveValue("a/b");
    act(() => (document.activeElement as HTMLElement).blur());
    await user.keyboard("/");
    expect(screen.getByRole("combobox")).toHaveFocus();
    expect(screen.getByRole("combobox")).toHaveValue("");
  });

  it("opens a full-screen view, keeps the text and gives the focus back", async () => {
    const user = userEvent.setup();
    const { container } = render(<form><Search label="Search recipes" view="fullscreen" items={items} name="q" trailing={<button type="button">Account</button>} /></form>);
    const bar = screen.getByRole("button", { name: "Search recipes" });
    await user.click(bar);
    const view = await screen.findByRole("dialog", { name: "Search recipes" });
    await waitFor(() => expect(screen.getByRole("combobox")).toHaveFocus());
    await user.keyboard("lemon");
    await waitFor(() => expect(options()).toEqual(["Lemon risotto"]));
    await expectNoAxeViolations(view);
    await user.click(screen.getByRole("option"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(bar).toHaveFocus();
    expect(bar).toHaveAccessibleName("Search recipes: Lemon risotto");
    expect(new FormData(container.querySelector("form")!).get("q")).toBe("Lemon risotto");
  });

  it("does nothing while disabled", async () => {
    const user = userEvent.setup();
    render(<Search label="Search" items={items} shortcut="mod+k" disabled />);
    await user.keyboard("{Control>}k{/Control}");
    expect(screen.getByRole("combobox")).toBeDisabled();
    expect(options()).toEqual([]);
  });
});

describe("Shortcut", () => {
  it("names the keys and keeps the browser's own shortcut from running too", () => {
    render(<><Search label="Search" items={items} shortcut="mod+k" /><Shortcut keys="shift+enter" /></>);
    expect(screen.getByText("Ctrl K")).toBeInTheDocument();
    expect(screen.getByText("Shift ↵")).toBeInTheDocument();
    // fireEvent says false when the event was cancelled.
    expect(fireEvent.keyDown(document.body, { key: "k", ctrlKey: true })).toBe(false);
    expect(fireEvent.keyDown(document.body, { key: "k" })).toBe(true);
  });
});
