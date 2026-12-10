import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { Button, ToggleButton } from "@/registry/components/button";
import { IconButton } from "@/registry/components/icon-button";
import {
  Card,
  CardActions,
  CardBody,
  CardContent,
  CardDescription,
  CardEyebrow,
  CardHeader,
  CardMedia,
  CardTitle,
  type CardVariant,
} from "@/registry/components/card";
import {
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/registry/components/dialog";
import { Switch } from "@/registry/components/switch";

async function expectNoAxeViolations(container: Element) {
  const result = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
  expect(result.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
}

describe("Button", () => {
  it("activates with keyboard and has no a11y violations", async () => {
    const onClick = vi.fn();
    const { container } = render(<Button onClick={onClick}>Save</Button>);
    const button = screen.getByRole("button", { name: "Save" });
    button.focus();
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard(" ");
    expect(onClick).toHaveBeenCalledTimes(2);
    await expectNoAxeViolations(container);
  });

  it("forwards motion to data-motion", () => {
    render(<Button motion="standard">Go</Button>);
    expect(screen.getByRole("button")).toHaveAttribute("data-motion", "standard");
  });

  it("toggle exposes aria-pressed", async () => {
    render(<ToggleButton>Bold</ToggleButton>);
    const button = screen.getByRole("button", { name: "Bold" });
    expect(button).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(button);
    expect(button).toHaveAttribute("aria-pressed", "true");
  });

  it("disabled buttons do not fire", async () => {
    const onClick = vi.fn();
    render(<Button disabled onClick={onClick}>Nope</Button>);
    await userEvent.click(screen.getByRole("button"));
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe("IconButton", () => {
  it("is named by aria-label", async () => {
    const { container } = render(
      <IconButton aria-label="Favorite">
        <svg aria-hidden="true" />
      </IconButton>,
    );
    expect(screen.getByRole("button", { name: "Favorite" })).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });
});

describe("Card", () => {
  it("renders as a link when interactive", async () => {
    const { container } = render(
      <Card interactive render={<a href="/post" />}>
        <CardTitle>Post</CardTitle>
        <CardContent>Body</CardContent>
      </Card>,
    );
    const link = screen.getByRole("link");
    expect(link).toHaveAttribute("href", "/post");
    expect(link).toHaveAttribute("data-interactive", "");
    await expectNoAxeViolations(container);
  });

  const variants: CardVariant[] = ["elevated", "filled", "outlined", "tonal", "primary", "tertiary"];

  it.each(variants)("renders %s variant with header slots and actions cleanly", async (variant) => {
    const { container } = render(
      <Card variant={variant} shape="large" motion="standard">
        <CardHeader leading={<span aria-hidden="true">★</span>} action={<Button size="xs">More</Button>}>
          <CardEyebrow>Category</CardEyebrow>
          <CardTitle>Card title</CardTitle>
          <CardDescription>Supporting summary.</CardDescription>
        </CardHeader>
        <CardContent>Body text.</CardContent>
        <CardActions>
          <Button variant="text" size="sm">
            Open
          </Button>
        </CardActions>
      </Card>,
    );
    const card = container.querySelector('[data-slot="card"]');
    expect(card).toHaveAttribute("data-variant", variant);
    expect(card).toHaveAttribute("data-motion", "standard");
    await expectNoAxeViolations(container);
  });

  it("supports horizontal inset media, selected and disabled states", async () => {
    const onSelect = vi.fn();
    const { container } = render(
      <>
        <Card
          orientation="horizontal"
          interactive
          selected
          render={<button type="button" aria-pressed="true" onClick={onSelect} />}
        >
          <CardMedia inset aspect="square" overlay={<span>New</span>}>
            <img src="/cover.png" alt="Cover" />
          </CardMedia>
          <CardBody>
            <CardHeader>
              <CardTitle>Selectable card</CardTitle>
            </CardHeader>
          </CardBody>
        </Card>
        <Card interactive disabled render={<button type="button" />}>
          <CardHeader>
            <CardTitle>Disabled card</CardTitle>
          </CardHeader>
        </Card>
      </>,
    );

    const selectable = screen.getByRole("button", { name: /Selectable card/ });
    expect(selectable).toHaveAttribute("data-orientation", "horizontal");
    expect(selectable).toHaveAttribute("data-selected", "");
    await userEvent.click(selectable);
    expect(onSelect).toHaveBeenCalledOnce();

    const disabledCard = screen.getByRole("button", { name: "Disabled card" });
    expect(disabledCard).toHaveAttribute("aria-disabled", "true");
    expect(disabledCard).toHaveAttribute("data-disabled", "");
    await expectNoAxeViolations(container);
  });
});

describe("Switch", () => {
  it("toggles with keyboard and exposes role=switch", async () => {
    const { container } = render(
      <label>
        <Switch /> Wi-Fi
      </label>,
    );
    const toggle = screen.getByRole("switch", { name: "Wi-Fi" });
    expect(toggle).toHaveAttribute("aria-checked", "false");
    toggle.focus();
    await userEvent.keyboard(" ");
    expect(toggle).toHaveAttribute("aria-checked", "true");
    await expectNoAxeViolations(container);
  });
});

describe("Dialog", () => {
  it("opens, is labelled, traps focus and closes on Escape", async () => {
    render(
      <Dialog>
        <DialogTrigger render={<Button />}>Delete</DialogTrigger>
        <DialogContent>
          <DialogTitle>Delete file?</DialogTitle>
          <DialogDescription>This cannot be undone.</DialogDescription>
          <DialogActions>
            <DialogClose render={<Button variant="text" />}>Cancel</DialogClose>
          </DialogActions>
        </DialogContent>
      </Dialog>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    const dialog = await screen.findByRole("dialog", { name: "Delete file?" });
    expect(dialog).toHaveAccessibleDescription("This cannot be undone.");
    await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));
    await expectNoAxeViolations(document.body);
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });
});
