import * as React from "react";
import axe from "axe-core";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type Mention, MentionButton, type MentionSource, Mentions, findMentions } from "@/registry/components/mentions";
import { PromptInput, PromptInputAttachments, PromptInputTextarea, usePromptInput } from "@/registry/components/prompt-input";
import { TextField } from "@/registry/components/text-field";

async function expectNoAxeViolations(container: Element) {
  const result = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
  expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(", ")}`)).toEqual([]);
}

const people = [{ value: "1", label: "Maya" }, { value: "2", label: "Maya Chen" }, { value: "3", label: "Jonas Berg" }];
const sources = (clear = () => {}): MentionSource[] => [
  { trigger: "@", label: "People", items: people },
  { trigger: "/", label: "Commands", items: [{ value: "plan", label: "plan" }, { value: "clear", label: "clear", onSelect: clear }] },
];
const names = (text: string) => findMentions(text, sources()).map(({ item, start, end }) => [item.label, text.slice(start, end)]);
const options = () => screen.queryAllByRole("option").map((item) => item.textContent);
const active = () => screen.queryAllByRole("option", { selected: true }).map((item) => item.textContent);
const closed = () => waitFor(() => expect(options()).toEqual([]));

function setup(props: Partial<React.ComponentProps<typeof Mentions>> = {}) {
  const [onSubmit, onMentionsChange, clear] = [vi.fn(), vi.fn(), vi.fn()];
  const { container } = render(
    <PromptInput onSubmit={onSubmit}>
      <Mentions sources={sources(clear)} onMentionsChange={onMentionsChange} {...props}>
        <PromptInputTextarea />
      </Mentions>
      <MentionButton trigger="@" label="Mention someone" />
    </PromptInput>,
  );
  const input = screen.getByRole("textbox", { name: "Message" }) as HTMLTextAreaElement;
  return { user: userEvent.setup(), container, input, onSubmit, onMentionsChange, clear };
}

describe("findMentions", () => {
  it("prefers the longest name and wants whole words", () => {
    expect(names("Ask @Maya Chen and @Maya, not @Mayaa or me@Maya")).toEqual([["Maya Chen", "@Maya Chen"], ["Maya", "@Maya"]]);
    expect(names("(@Jonas Berg)")).toEqual([["Jonas Berg", "@Jonas Berg"]]);
  });

  it("finds commands at the start only, and not the ones that run", () => {
    expect(names("/plan a trip")).toEqual([["plan", "/plan"]]);
    expect(names("either /plan")).toEqual([]);
    expect(names("/clear")).toEqual([]);
  });
});

describe("Mentions", () => {
  it("lists while typing, inserts with Enter, and Enter sends once the list is gone", async () => {
    const { user, container, input, onSubmit, onMentionsChange } = setup();
    await user.type(input, "Hi @");
    await waitFor(() => expect(options()).toEqual(["Maya", "Maya Chen", "Jonas Berg"]));
    expect(input).toHaveAttribute("aria-activedescendant", screen.getAllByRole("option")[0]!.id);
    expect(input).toHaveFocus();
    await expectNoAxeViolations(container);
    await user.keyboard("jo");
    await waitFor(() => expect(options()).toEqual(["Jonas Berg"]));
    await user.keyboard("{Enter}");
    expect(input).toHaveValue("Hi @Jonas Berg ");
    expect(onSubmit).not.toHaveBeenCalled();
    // The space after a finished mention doesn't bring the list back.
    await closed();
    const mentions = onMentionsChange.mock.lastCall![0] as Mention[];
    expect(mentions.map(({ item, start, end }) => [item.value, start, end])).toEqual([["3", 3, 14]]);
    await user.keyboard("bye{Enter}");
    expect(onSubmit).toHaveBeenCalledWith({ text: "Hi @Jonas Berg bye", files: [] }, expect.anything());
    await waitFor(() => expect(onMentionsChange).toHaveBeenLastCalledWith([]));
  });

  it("moves with the arrow keys and wraps, and Tab picks too", async () => {
    const { user, input } = setup();
    await user.type(input, "@");
    await waitFor(() => expect(active()).toEqual(["Maya"]));
    await user.keyboard("{ArrowUp}");
    expect(active()).toEqual(["Jonas Berg"]);
    await user.keyboard("{ArrowDown}{ArrowDown}{Tab}");
    expect(input).toHaveValue("@Maya Chen ");
    expect(input).toHaveFocus();
  });

  it("keeps offering the longer name after the shorter one is complete", async () => {
    const { user, input } = setup();
    await user.type(input, "@Maya");
    await waitFor(() => expect(options()).toEqual(["Maya", "Maya Chen"]));
    await user.keyboard(" is here");
    await closed();
  });

  it("closes with Escape for this mention only", async () => {
    const { user, input } = setup();
    await user.type(input, "@ma");
    await waitFor(() => expect(options()).toHaveLength(2));
    await user.keyboard("{Escape}");
    await closed();
    await user.keyboard("y");
    expect(options()).toEqual([]);
    await user.keyboard(" @");
    await waitFor(() => expect(options()).toHaveLength(3));
  });

  it("deletes a whole mention with Backspace, and letters everywhere else", async () => {
    const { user, input } = setup();
    await user.type(input, "Hi @Jonas Berg");
    await user.keyboard("{Backspace}");
    expect(input).toHaveValue("Hi ");
    await user.keyboard("{Backspace}");
    expect(input).toHaveValue("Hi");
  });

  it("runs a command and takes its text away", async () => {
    const { user, input, clear } = setup();
    await user.type(input, "/cl");
    await waitFor(() => expect(options()).toEqual(["clear"]));
    await user.click(screen.getByRole("option"));
    expect(clear).toHaveBeenCalledOnce();
    expect(input).toHaveValue("");
    await user.type(input, "and /");
    expect(options()).toEqual([]);
  });

  it("types the trigger from the toolbar, at the end of a prompt nobody has been in", async () => {
    const onSubmit = vi.fn();
    render(
      <PromptInput onSubmit={onSubmit} defaultValue="Ask">
        <Mentions sources={sources()}><PromptInputTextarea /></Mentions>
        <MentionButton trigger="@" label="Mention someone" />
      </PromptInput>,
    );
    const input = screen.getByRole("textbox", { name: "Message" }) as HTMLTextAreaElement;
    input.setSelectionRange(0, 0);
    await userEvent.click(screen.getByRole("button", { name: "Mention someone" }));
    expect(input).toHaveValue("Ask @");
    await waitFor(() => expect(options()).toHaveLength(3));
  });

  it("loads from a server, and still knows a mention after the results change", async () => {
    const user = userEvent.setup();
    const onMentionsChange = vi.fn();
    const onQueryChange = vi.fn();
    const Remote = ({ items, loading }: { items: typeof people; loading?: boolean }) => (
      <Mentions sources={[{ trigger: "#", items, loading, filter: false, onQueryChange }]} onMentionsChange={onMentionsChange}>
        <TextField label="Comment" multiline />
      </Mentions>
    );
    const { rerender } = render(<Remote items={[]} loading />);
    const input = screen.getByRole("textbox", { name: "Comment" });
    await user.type(input, "#ber");
    expect(onQueryChange).toHaveBeenLastCalledWith("ber");
    expect(await screen.findByText("Searching…")).toBeInTheDocument();
    rerender(<Remote items={[people[2]!]} />);
    await waitFor(() => expect(options()).toEqual(["Jonas Berg"]));
    await user.keyboard("{Enter}");
    expect(input).toHaveValue("#Jonas Berg ");
    rerender(<Remote items={[]} />);
    await user.type(input, "ok");
    expect((onMentionsChange.mock.lastCall![0] as Mention[]).map(({ item }) => item.label)).toEqual(["Jonas Berg"]);
  });

  it("mentions a prompt's attached files, until they're removed", async () => {
    const onMentionsChange = vi.fn();
    const Field = () => {
      const { files, setValue } = usePromptInput();
      return (
        <Mentions
          onMentionsChange={onMentionsChange}
          sources={[
            { trigger: "@", items: files.map(({ name }) => ({ value: name, label: name })) },
            { trigger: "/", items: [{ value: "clear", label: "clear", onSelect: () => setValue("") }] },
          ]}
        >
          <PromptInputTextarea />
        </Mentions>
      );
    };
    const { container } = render(
      <PromptInput accept=".pdf" onSubmit={() => {}}>
        <PromptInputAttachments />
        <Field />
      </PromptInput>,
    );
    const names = () => (onMentionsChange.mock.lastCall![0] as Mention[]).map(({ item }) => item.label);
    const input = screen.getByRole("textbox", { name: "Message" }) as HTMLTextAreaElement;
    await userEvent.upload(container.querySelector<HTMLInputElement>("input[type=file]")!, new File(["a"], "plan.pdf"));
    await userEvent.type(input, "Read @pl");
    await waitFor(() => expect(options()).toEqual(["plan.pdf"]));
    await userEvent.keyboard("{Enter}");
    expect(input).toHaveValue("Read @plan.pdf ");
    expect(names()).toEqual(["plan.pdf"]);

    await userEvent.click(screen.getByRole("button", { name: "Remove plan.pdf" }));
    expect(names()).toEqual([]);

    // A command at the start can empty the rest of the prompt.
    input.setSelectionRange(0, 0);
    await userEvent.type(input, "/cl", { initialSelectionStart: 0 });
    await waitFor(() => expect(options()).toHaveLength(1));
    await userEvent.keyboard("{Enter}");
    expect(input).toHaveValue("");
  });

  it("leaves Enter alone while an input method is composing", async () => {
    const { user, input } = setup();
    await user.type(input, "@ma");
    await waitFor(() => expect(options()).toHaveLength(2));
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true, isComposing: true }));
    expect(input).toHaveValue("@ma");
  });
});
