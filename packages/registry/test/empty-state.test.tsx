import axe from "axe-core";
import { render, screen } from "@testing-library/react";
import { Button } from "@/registry/components/button";
import { EmptyState } from "@/registry/components/empty-state";

describe("EmptyState", () => {
  it("says what's missing and offers a way on", async () => {
    const { container } = render(
      <EmptyState title="No invoices yet" description="They show up here." level={2}>
        <Button>New invoice</Button>
      </EmptyState>,
    );
    expect(screen.getByRole("heading", { level: 2, name: "No invoices yet" })).toBeInTheDocument();
    expect(screen.getByText("They show up here.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "New invoice" })).toBeInTheDocument();
    expect(container.querySelector("[data-slot=empty-state-art]")).toHaveAttribute("aria-hidden", "true");
    expect((await axe.run(container, { rules: { "color-contrast": { enabled: false }, "heading-order": { enabled: false } } })).violations).toEqual([]);
  });

  it("keeps the same shapes when the scene changes, so they can morph", () => {
    const { container, rerender } = render(<EmptyState title="Nothing" />);
    const shapes = [...container.querySelectorAll("[data-slot=shape]")];
    for (const scene of ["search", "error", "offline", "done"] as const) {
      rerender(<EmptyState title="Nothing" scene={scene} />);
      expect([...container.querySelectorAll("[data-slot=shape]")]).toEqual(shapes);
      expect(container.firstElementChild).toHaveAttribute("data-scene", scene);
    }
  });

  it("takes an icon, another picture or none", () => {
    const { container, rerender } = render(<EmptyState title="A" icon={<svg data-testid="icon" />} />);
    expect(screen.getByTestId("icon")).toBeInTheDocument();
    rerender(<EmptyState title="A" media={<img alt="A quiet harbor" src="data:," />} />);
    expect(screen.getByRole("img", { name: "A quiet harbor" })).toBeInTheDocument();
    expect(container.querySelector("[data-slot=empty-state-art]")).toBeNull();
    rerender(<EmptyState title="A" media={null} />);
    expect(container.querySelector("svg, img")).toBeNull();
  });

  it("is read out only when asked to", () => {
    const { rerender } = render(<EmptyState title="No results" />);
    expect(screen.queryByRole("status")).toBeNull();
    rerender(<EmptyState title="No results" announce />);
    expect(screen.getByRole("status")).toHaveTextContent("No results");
  });
});
