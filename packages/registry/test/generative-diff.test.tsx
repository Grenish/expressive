import axe from "axe-core";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { GenerativeDiff, applyDecisions, type GenerativeDiffProps } from "@/registry/components/generative-diff";

const button = (name: string) => screen.getByRole("button", { name });
const changes = () => [...document.querySelectorAll<HTMLElement>("[data-change]")];
const states = () => changes().map((node) => node.dataset.decision);
const status = () => screen.getByRole("status").textContent;
const current = () => document.querySelector<HTMLElement>("[aria-current]")?.dataset.change;

const file = ["import a", "", "const pace = 80;", "", "one", "two", "three", "four", "five", "six", "return pace;", ""].join("\n");
const edited = file.replace("80", "65").replace("return pace;", "if (!pace) return;\nreturn pace;");

describe("GenerativeDiff", () => {
  it("walks through the changes and hands back the text so far", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { container } = render(<GenerativeDiff format="code" name="pace.ts" before={file} after={edited} onChange={onChange} />);
    expect(states()).toEqual(["pending", "pending"]);
    expect(status()).toBe("Change 1 of 2: replace “const pace = 80;” with “const pace = 65;”");

    await user.click(button("Accept"));
    expect(onChange).toHaveBeenLastCalledWith(file.replace("80", "65"), { decisions: { 1: "accepted" }, pending: 1 });
    expect(current()).toBe("2");
    expect(button("Accept")).toHaveFocus();

    await user.click(button("Reject"));
    expect(onChange).toHaveBeenLastCalledWith(file.replace("80", "65"), { decisions: { 1: "accepted", 2: "rejected" }, pending: 0 });
    expect(status()).toContain("1 accepted, 1 rejected");
    expect(screen.getByText("1 line not added")).toBeInTheDocument();
    // The button is gone, so focus stays with the review.
    expect(screen.getByRole("group", { name: "pace.ts" })).toHaveFocus();

    await user.click(button("Undo"));
    expect(states()).toEqual(["accepted", "pending"]);
    const result = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
    expect(result.violations.map((v) => v.id)).toEqual([]);
  });

  it("decides the rest at once and keeps what was already decided", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<GenerativeDiff format="code" before={file} after={edited} onChange={onChange} />);
    await user.click(button("Reject"));
    await user.click(button("Accept all"));
    expect(states()).toEqual(["rejected", "accepted"]);
    await user.click(button("Undo all"));
    expect(states()).toEqual(["pending", "pending"]);
    expect(onChange).toHaveBeenLastCalledWith(file, { decisions: {}, pending: 2 });
    await user.click(button("Accept all"));
    expect(onChange).toHaveBeenLastCalledWith(edited, expect.objectContaining({ pending: 0 }));
  });

  it("moves with the arrows and by clicking a change", async () => {
    const user = userEvent.setup();
    render(<GenerativeDiff format="code" before={file} after={edited} />);
    await user.click(button("Previous change"));
    expect(current()).toBe("2");
    await user.click(button("Next change"));
    expect(current()).toBe("1");
    await user.click(changes()[1]!);
    expect(current()).toBe("2");
  });

  it("folds unchanged lines until someone opens them", async () => {
    const user = userEvent.setup();
    render(<GenerativeDiff format="code" before={file} after={edited} context={1} />);
    expect(screen.queryByText("three")).not.toBeInTheDocument();
    await user.click(button("5 unchanged lines"));
    expect(screen.getByText("three")).toBeInTheDocument();
  });

  it("shows whole phrases in prose instead of scattered words", () => {
    render(<GenerativeDiff before="You can start here at the pier. It is quite windy." after="Start at Old North Pier. It gets windy." />);
    expect(changes().map((node) => node.textContent)).toEqual([
      "Removed: You can start here at the pierAdded: Start at Old North Pier",
      "Removed: is quiteAdded: gets",
    ]);
  });

  it("treats text the model hasn't reached as unchanged, and waits before asking", () => {
    const before = "One fine day we left the harbor early.";
    const after = "One cold day we left the harbor late.";
    const props: GenerativeDiffProps = { before, after: after.slice(0, 12), streaming: true };
    const { container, rerender } = render(<GenerativeDiff {...props} />);
    expect(status()).toBe("Writing changes");
    expect(container.querySelectorAll("del")).toHaveLength(1);
    expect(container.querySelector("del")).toHaveTextContent("fine");
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    rerender(<GenerativeDiff before={before} after={after} />);
    expect(status()).toBe("Change 1 of 2: replace “fine” with “cold”");
  });

  it("starts a new review when the proposal changes, and can be controlled", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<GenerativeDiff before="a b" after="a c" />);
    await user.click(button("Accept"));
    expect(states()).toEqual(["accepted"]);
    rerender(<GenerativeDiff before="a b" after="a d" />);
    expect(states()).toEqual(["pending"]);
    rerender(<GenerativeDiff before="a b" after="a d" decisions={{ 1: "rejected" }} />);
    expect(states()).toEqual(["rejected"]);
  });

  it("says so when nothing changed", () => {
    render(<GenerativeDiff before="Same" after="Same" />);
    expect(status()).toBe("No changes");
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("colors lines with your highlighter and ignores tokens that don't match", () => {
    const highlight = (code: string) => code.split("\n").map((line) => line.startsWith("bad") ? [{ content: "other" }] : [{ content: line, className: "token" }]);
    const { container } = render(<GenerativeDiff format="code" before={"let a = 1;\nbad"} after={"let a = 2;\nbad"} highlight={highlight} />);
    expect([...container.querySelectorAll("code")].map((line) => line.textContent)).toEqual(["let a = 1;", "let a = 2;", "bad"]);
    expect(container.querySelectorAll(".token").length).toBeGreaterThan(1);
  });
});

describe("applyDecisions", () => {
  it("gives back either text exactly", () => {
    for (const format of ["code", "prose"] as const) {
      expect(applyDecisions(file, edited, {}, format)).toBe(file);
      const all = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [i + 1, "accepted" as const]));
      expect(applyDecisions(file, edited, all, format)).toBe(edited);
    }
  });

  it("keeps the file's line endings and doesn't report them as changes", () => {
    const windows = file.replaceAll("\n", "\r\n");
    expect(applyDecisions(windows, edited, { 1: "accepted" }, "code")).toBe(windows.replace("80", "65"));
    render(<GenerativeDiff format="code" before={windows} after={file.trimEnd()} />);
    expect(status()).toBe("No changes");
  });

  it("handles new and emptied files", () => {
    expect(applyDecisions("", "a\nb\n", { 1: "accepted" }, "code")).toBe("a\nb\n");
    expect(applyDecisions("a\nb\n", "", { 1: "accepted" }, "code")).toBe("");
    expect(applyDecisions("", "a\nb\n", { 1: "rejected" }, "code")).toBe("");
  });

  it("shows a long text that was fully rewritten as one change", () => {
    const text = (word: string) => `Title. ${Array.from({ length: 1000 }, (_, i) => `${word}${i}`).join(" ")} End.`;
    render(<GenerativeDiff before={text("a")} after={text("b").replaceAll(" ", "  ")} />);
    expect(changes()).toHaveLength(1);
    expect(applyDecisions(text("a"), text("b").replaceAll(" ", "  "), { 1: "accepted" })).toBe(text("b").replaceAll(" ", "  "));
  });

  it("round-trips random edits", () => {
    let seed = 7;
    const random = (n: number) => (seed = (seed * 16807) % 2147483647) % n;
    const vocabulary = ["the", " ", " ", "sea", ".", ". ", "\n", "\n\n", "a", "ferry", ", ", "日本語"];
    const make = () => Array.from({ length: random(40) }, () => vocabulary[random(vocabulary.length)]).join("");
    const all = Object.fromEntries(Array.from({ length: 60 }, (_, i) => [i + 1, "accepted" as const]));
    for (let i = 0; i < 300; i++) {
      const before = make(), after = make();
      expect(applyDecisions(before, after, {})).toBe(before);
      expect(applyDecisions(before, after, all)).toBe(after);
    }
  });
});
