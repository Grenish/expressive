import axe from "axe-core";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Questionnaire, type QuestionnaireProps, type QuestionnaireQuestion } from "@/registry/components/questionnaire";

const questions: QuestionnaireQuestion[] = [
  { id: "when", question: "When are you going?", options: [{ label: "In spring", description: "Mild, and quiet" }, { label: "In summer", recommended: true }] },
  { id: "likes", question: "What do you like?", multiple: true, options: [{ value: "food", label: "Eating well" }, { value: "music", label: "Live music" }] },
  { id: "notes", question: "Anything else?", optional: true },
];
const button = (name: string) => screen.getByRole("button", { name });
const field = (name: string) => screen.getByRole("textbox", { name }) as HTMLTextAreaElement;

async function expectNoAxeViolations(container: Element) {
  const result = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
  expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(", ")}`)).toEqual([]);
}
function setup(props: Partial<QuestionnaireProps> = {}) {
  const onSubmit = vi.fn();
  const view = render(<Questionnaire questions={questions} onSubmit={onSubmit} {...props} />);
  return { user: userEvent.setup(), onSubmit, ...view };
}

describe("Questionnaire", () => {
  it("asks one question at a time and sends every answer at the end", async () => {
    const { user, onSubmit, container } = setup();
    await expectNoAxeViolations(container);
    expect(document.body).toHaveFocus();
    expect(screen.getByRole("radiogroup", { name: "When are you going?" })).toHaveAccessibleDescription("1 of 3");
    expect(screen.getByRole("radio", { name: "In spring" })).toHaveAccessibleDescription("Mild, and quiet");
    expect(button("Continue")).toBeDisabled();

    // A click goes on by itself, and the next question takes the focus.
    await user.click(screen.getByRole("radio", { name: /In summer/ }));
    await waitFor(() => expect(screen.getByRole("group", { name: "What do you like?" })).toBeInTheDocument());
    await waitFor(() => expect(screen.getByRole("checkbox", { name: "Eating well" })).toHaveFocus());
    await expectNoAxeViolations(container);

    await user.click(screen.getByRole("checkbox", { name: "Live music" }));
    await user.click(screen.getByRole("checkbox", { name: "Eating well" }));
    await user.type(field("Something else"), " Tiny museums ");
    await user.click(button("Continue"));

    expect(field("Anything else?")).toHaveFocus();
    await expectNoAxeViolations(container);
    expect(onSubmit).not.toHaveBeenCalled();
    await user.click(button("Skip"));
    expect(onSubmit).toHaveBeenCalledExactlyOnceWith({ when: ["In summer"], likes: ["food", "music", "Tiny museums"] });

    const answers = screen.getByRole("group", { name: "Your answers" });
    expect(answers).toHaveFocus();
    expect([...answers.querySelectorAll("dd")].map((answer) => answer.textContent)).toEqual(["In summer", "Eating well, Live music, Tiny museums", "Skipped"]);
    await expectNoAxeViolations(container);
  });

  it("works from the keyboard, without running ahead of the arrow keys", async () => {
    const { user, onSubmit } = setup({ autoFocus: true });
    await waitFor(() => expect(screen.getByRole("radio", { name: "In spring" })).toHaveFocus());
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("radio", { name: /In summer/ })).toBeChecked();
    await act(() => new Promise((resolve) => setTimeout(resolve, 400)));
    expect(screen.getByRole("radiogroup")).toBeInTheDocument();
    await user.keyboard("{Enter}");

    // Number keys toggle, and the last number goes to the text field.
    expect(screen.getByRole("checkbox", { name: "Eating well" })).toHaveFocus();
    await user.keyboard("2");
    expect(screen.getByRole("checkbox", { name: "Live music" })).toBeChecked();
    await user.keyboard("3");
    expect(field("Something else")).toHaveFocus();
    await user.keyboard("12 bars{Shift>}{Enter}{/Shift}or so{Enter}");
    await user.keyboard("No fish{Enter}");
    expect(onSubmit).toHaveBeenCalledExactlyOnceWith({ when: ["In summer"], likes: ["music", "12 bars\nor so"], notes: ["No fish"] });
  });

  it("takes the choice you're on with Enter, even before anything is picked", async () => {
    const { user, onSubmit } = setup({ autoFocus: true, questions: questions.slice(0, 1) });
    await waitFor(() => expect(screen.getByRole("radio", { name: "In spring" })).toHaveFocus());
    expect(button("Send")).toBeDisabled();
    await user.keyboard("{Enter}");
    expect(onSubmit).toHaveBeenCalledExactlyOnceWith({ when: ["In spring"] });
  });

  it("takes either a choice or typed text for a single answer, and keeps what was typed", async () => {
    const { user } = setup({ autoAdvance: false });
    await user.click(screen.getByRole("radio", { name: "In spring" }));
    await user.type(field("Something else"), "Next May");
    expect(screen.getByRole("radio", { name: "In spring" })).not.toBeChecked();
    await user.click(screen.getByRole("radio", { name: "In spring" }));
    expect(field("Something else")).toHaveValue("Next May");
    expect(screen.getByRole("radio", { name: "In spring" })).toBeChecked();
    // Back to the typed answer.
    await user.click(field("Something else"));
    expect(screen.getByRole("radio", { name: "In spring" })).not.toBeChecked();
    await user.click(button("Continue"));
    await user.click(button("Previous question"));
    expect(field("Something else")).toHaveValue("Next May");
    expect(button("Continue")).toBeEnabled();
    expect(screen.queryByRole("button", { name: "Previous question" })).not.toBeInTheDocument();
  });

  it("goes on once, when someone is faster than the delay", async () => {
    const { user } = setup();
    await user.click(screen.getByRole("radio", { name: "In spring" }));
    await user.click(button("Continue"));
    await act(() => new Promise((resolve) => setTimeout(resolve, 400)));
    expect(screen.getByRole("group", { name: "What do you like?" })).toBeInTheDocument();
  });

  it("can be skipped, and shows answers from a saved chat", async () => {
    const onDismiss = vi.fn();
    const { user, onSubmit, container, rerender } = setup({ onDismiss });
    await user.click(button("Skip the questions"));
    expect(onDismiss).toHaveBeenCalledOnce();
    expect(onSubmit).not.toHaveBeenCalled();
    expect(container.querySelector("[data-slot=questionnaire]")).toHaveAttribute("data-state", "skipped");
    expect(screen.getByText("Skipped")).toBeInTheDocument();

    (document.activeElement as HTMLElement).blur();
    rerender(<Questionnaire questions={questions} answers={{ when: ["Next May"], likes: ["music"] }} />);
    expect([...container.querySelectorAll("dd")].map((answer) => answer.textContent)).toEqual(["Next May", "Live music", "Skipped"]);
    expect(document.body).toHaveFocus();

    // `null` means they haven't answered yet.
    rerender(<Questionnaire questions={questions} answers={null} />);
    expect(screen.getByRole("radiogroup", { name: "When are you going?" })).toBeInTheDocument();
  });

  it("works with bare questions, and leaves composing text alone", async () => {
    const { user, onSubmit } = setup({ questions: [{ question: "Name it", other: false, options: [{ label: "Fern" }, { label: "Moss" }] }, { question: "Why?" }] });
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: "Moss" }));
    await waitFor(() => expect(field("Why?")).toHaveFocus());
    await user.keyboard("{Enter}");
    expect(onSubmit).not.toHaveBeenCalled();
    await user.keyboard("It’s soft");
    fireEvent.keyDown(field("Why?"), { key: "Enter", isComposing: true });
    expect(onSubmit).not.toHaveBeenCalled();
    await user.keyboard("{Enter}");
    expect(onSubmit).toHaveBeenCalledExactlyOnceWith({ "Name it": ["Moss"], "Why?": ["It’s soft"] });
  });
});
