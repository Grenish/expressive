import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { OnboardingBlock } from "@/registry/components/blocks/onboarding";

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const heading = (name: string) => screen.getByRole("heading", { name });

async function expectNoAxeViolations(container: Element) {
  const result = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
  expect(result.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
}

describe("OnboardingBlock", () => {
  it("validates each step, moves focus to the new step and keeps answers when going back", async () => {
    const { container } = render(<OnboardingBlock />);
    await expectNoAxeViolations(container);

    await userEvent.click(button("Continue"));
    expect(screen.getByText("Enter your name.")).toBeVisible();
    expect(screen.getByRole("alert")).toHaveTextContent("Choose the option that fits best.");
    expect(screen.getByLabelText("Your name")).toHaveFocus();

    await userEvent.type(screen.getByLabelText("Your name"), "Ada Lovelace");
    await userEvent.click(screen.getByRole("radio", { name: /Designer/ }));
    await userEvent.click(button("Continue"));
    expect(heading("What are you into?")).toHaveFocus();
    expect(screen.getByText("Step 2 of 3")).toBeInTheDocument();

    await userEvent.click(button("Continue"));
    expect(screen.getByRole("alert")).toHaveTextContent("Pick at least 3 topics to continue.");
    await userEvent.click(button("Typography"));
    await userEvent.click(button("Motion"));
    expect(screen.getByRole("status")).toHaveTextContent("2 selected · pick 1 more");
    await userEvent.click(button("3D"));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await userEvent.click(button("3D"));
    await expectNoAxeViolations(container);

    await userEvent.click(button("Back"));
    expect(heading("Let’s get to know you")).toHaveFocus();
    expect(screen.getByLabelText("Your name")).toHaveValue("Ada Lovelace");
    expect(screen.getByRole("radio", { name: /Designer/ })).toBeChecked();

    await userEvent.click(button("Continue"));
    expect(button("Typography")).toHaveAttribute("aria-pressed", "true");
    expect(button("Motion")).toHaveAttribute("aria-pressed", "true");
    expect(button("Color")).toHaveAttribute("aria-pressed", "false");
  });

  it("filters topics, adds one from the empty state and selects exact matches with Enter", async () => {
    render(<OnboardingBlock initialValues={{ name: "Ada", role: "design" }} />);
    await userEvent.click(button("Continue"));

    const search = screen.getByLabelText("Search or add a topic");
    await userEvent.type(search, "kern");
    expect(screen.getByText("No topics match “kern”")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Typography" })).not.toBeInTheDocument();
    await userEvent.click(button("Add “kern”"));
    expect(search).toHaveValue("");
    expect(button("kern")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("group", { name: "Added by you" })).toContainElement(button("kern"));

    await userEvent.type(search, "MOTION{Enter}");
    expect(button("Motion")).toHaveAttribute("aria-pressed", "true");
    expect(heading("What are you into?")).toBeInTheDocument();

    // A topic someone typed stays listed after it's unselected.
    await userEvent.click(button("kern"));
    expect(button("kern")).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("status")).toHaveTextContent("1 selected · pick 2 more");
  });

  it("previews the accent color, saves every answer and reopens a step from the summary", async () => {
    const onComplete = vi.fn();
    const { container } = render(
      <OnboardingBlock
        onComplete={onComplete}
        initialValues={{ name: " Ada Lovelace ", role: "research", interests: ["Color", "Motion", "3D"] }}
      />,
    );
    const root = container.querySelector<HTMLElement>('[data-slot="onboarding"]')!;
    await userEvent.click(button("Continue"));
    await userEvent.click(button("Continue"));
    expect(heading("Make it yours")).toHaveFocus();

    expect(root.style.getPropertyValue("--ex-color-primary")).toBe("");
    await userEvent.click(screen.getByRole("radio", { name: "Teal" }));
    expect(root.style.getPropertyValue("--ex-color-primary")).toMatch(/^light-dark\(/);
    await userEvent.click(screen.getByRole("switch", { name: "Weekly picks" }));
    await userEvent.click(button("Finish setup"));

    expect(await screen.findByRole("heading", { name: "You’re all set, Ada!" })).toHaveFocus();
    expect(onComplete).toHaveBeenCalledWith({
      name: "Ada Lovelace",
      role: "research",
      interests: ["Color", "Motion", "3D"],
      seed: "#008c9a",
      weeklyPicks: false,
    });
    expect(screen.getByText("Teal color · Weekly picks off")).toBeVisible();
    expect(screen.getByRole("link", { name: "Go to my feed" })).toHaveAttribute("href", "#home");
    await expectNoAxeViolations(container);

    await userEvent.click(button("Edit topics"));
    expect(heading("What are you into?")).toHaveFocus();
    expect(button("3D")).toHaveAttribute("aria-pressed", "true");
    expect(root.style.getPropertyValue("--ex-color-primary")).toMatch(/^light-dark\(/);
  });

  it("keeps the answers and offers a retry when saving fails", async () => {
    const onComplete = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValue(undefined);
    render(
      <OnboardingBlock
        onComplete={onComplete}
        minInterests={1}
        initialValues={{ name: "Lin", role: "student", interests: ["AI tools"], seed: "#d45049" }}
      />,
    );
    await userEvent.click(button("Continue"));
    await userEvent.click(button("Continue"));
    await userEvent.click(button("Finish setup"));

    expect(await screen.findByText("Couldn’t finish setup")).toBeVisible();
    expect(screen.getByRole("radio", { name: "Coral" })).toBeChecked();
    expect(button("Finish setup")).toBeEnabled();

    await userEvent.click(button("Finish setup"));
    expect(await screen.findByRole("heading", { name: "You’re all set, Lin!" })).toBeInTheDocument();
    expect(onComplete).toHaveBeenCalledTimes(2);
  });
});
