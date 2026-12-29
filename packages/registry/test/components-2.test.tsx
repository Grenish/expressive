import * as React from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { Checkbox } from "@/registry/components/checkbox";
import { Radio, RadioGroup } from "@/registry/components/radio-group";
import { Slider } from "@/registry/components/slider";
import { TextField } from "@/registry/components/text-field";
import { Fab } from "@/registry/components/fab";
import { AssistChip, FilterChip, InputChip } from "@/registry/components/chip";
import { NavigationBar, NavigationBarItem } from "@/registry/components/navigation-bar";
import { NavigationRail, NavigationRailItem } from "@/registry/components/navigation-rail";
import { TopAppBar } from "@/registry/components/top-app-bar";
import { CircularProgress, LinearProgress } from "@/registry/components/progress";
import { Tooltip } from "@/registry/components/tooltip";
import { SnackbarProvider, useSnackbar } from "@/registry/components/snackbar";
import { Button, ToggleButton } from "@/registry/components/button";
import { IconButton } from "@/registry/components/icon-button";
import { Calendar } from "@/registry/components/calendar";

describe("NavigationBar variants", () => {
  it("names each item once in every layout, label mode and variant", async () => {
    const svg = <svg aria-hidden="true" />;
    const { container } = render(
      <>
        <NavigationBar aria-label="Floating" variant="floating" layout="horizontal" labels="selected">
          <NavigationBarItem href="/a" icon={svg} label="Home" active />
          <NavigationBarItem href="/b" icon={svg} label="Inbox" badge={1200} />
        </NavigationBar>
        <NavigationBar aria-label="Icons" labels="none" layout="auto">
          <NavigationBarItem href="/c" icon={svg} label="Files" />
        </NavigationBar>
      </>,
    );
    const floating = screen.getByRole("navigation", { name: "Floating" });
    expect(floating).toHaveAttribute("data-variant", "floating");
    expect(floating).toHaveAttribute("data-layout", "horizontal");
    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Inbox" })).toBeInTheDocument();
    // Large counts cap at 999+.
    expect(screen.getByText("999+")).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Icons" })).toHaveAttribute("data-labels", "none");
    expect(screen.getByRole("link", { name: "Files" })).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });
});

describe("Calendar year picker", () => {
  it("opens from the caption, jumps to a year and closes on Escape", async () => {
    const user = userEvent.setup();
    const { container } = render(<Calendar mode="single" defaultMonth={new Date(2026, 11, 1)} />);
    const caption = screen.getByRole("button", { name: /December 2026/ });
    expect(caption).toHaveAttribute("aria-expanded", "false");

    await user.click(caption);
    const years = screen.getByRole("group", { name: "Choose a year" });
    expect(screen.getByRole("button", { name: "2026", pressed: true })).toHaveFocus();
    await user.keyboard("{ArrowDown}{ArrowRight}");
    expect(screen.getByRole("button", { name: "2030" })).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(years).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /December 2030/ })).toHaveAttribute("aria-expanded", "false");

    await user.click(screen.getByRole("button", { name: /December 2030/ }));
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("group", { name: "Choose a year" })).not.toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it("keeps native dropdowns when captionLayout asks for them", () => {
    render(<Calendar mode="single" captionLayout="dropdown" defaultMonth={new Date(2026, 11, 1)} />);
    expect(screen.queryByRole("button", { name: /December 2026/ })).not.toBeInTheDocument();
    expect(screen.getAllByRole("combobox").length).toBeGreaterThan(0);
  });
});

describe("Button icon sizes", () => {
  it("makes icon buttons from size, and keeps the IconButton alias working", async () => {
    const { container } = render(
      <>
        <Button size="icon" variant="standard" aria-label="Search">
          <svg aria-hidden="true" />
        </Button>
        <ToggleButton size="icon-md" variant="filled" width="wide" aria-label="Favorite">
          <svg aria-hidden="true" />
        </ToggleButton>
        <IconButton size="xs" aria-label="Close">
          <svg aria-hidden="true" />
        </IconButton>
        <Button>Save</Button>
      </>,
    );
    const search = screen.getByRole("button", { name: "Search" });
    expect(search).toHaveAttribute("data-slot", "button");
    expect(search).toHaveAttribute("data-icon");
    expect(search).toHaveAttribute("data-variant", "standard");
    expect(search.className).toMatch(/\bw-10\b/);

    const favorite = screen.getByRole("button", { name: "Favorite" });
    expect(favorite).toHaveAttribute("aria-pressed", "false");
    expect(favorite.className).toMatch(/\bw-18\b/);
    await userEvent.click(favorite);
    expect(favorite).toHaveAttribute("aria-pressed", "true");

    // The deprecated alias renders the same Button: icon-xs, standard.
    const close = screen.getByRole("button", { name: "Close" });
    expect(close).toHaveAttribute("data-size", "icon-xs");
    expect(close).toHaveAttribute("data-variant", "standard");

    expect(screen.getByRole("button", { name: "Save" })).not.toHaveAttribute("data-icon");
    await expectNoAxeViolations(container);
  });
});

async function expectNoAxeViolations(container: Element) {
  const result = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
  expect(result.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
}

const icon = <svg aria-hidden="true" />;

describe("Checkbox", () => {
  it("toggles with Space and supports indeterminate", async () => {
    const { container } = render(
      <>
        <label>
          <Checkbox /> Email me
        </label>
        <label>
          <Checkbox indeterminate /> All
        </label>
      </>,
    );
    const box = screen.getByRole("checkbox", { name: "Email me" });
    box.focus();
    await userEvent.keyboard(" ");
    expect(box).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("checkbox", { name: "All" })).toHaveAttribute("aria-checked", "mixed");
    await expectNoAxeViolations(container);
  });
});

describe("RadioGroup", () => {
  it("moves selection with arrow keys", async () => {
    const { container } = render(
      <RadioGroup aria-label="Size" defaultValue="s">
        <label>
          <Radio value="s" /> Small
        </label>
        <label>
          <Radio value="m" /> Medium
        </label>
      </RadioGroup>,
    );
    const small = screen.getByRole("radio", { name: "Small" });
    small.focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("radio", { name: "Medium" })).toHaveAttribute("aria-checked", "true");
    await expectNoAxeViolations(container);
  });
});

describe("Slider", () => {
  it("renders one thumb per value and steps with arrows", async () => {
    const { container } = render(<Slider defaultValue={[20, 80]} thumbLabels={["Min", "Max"]} />);
    const [min, max] = screen.getAllByRole("slider");
    expect(min).toHaveAccessibleName("Min");
    expect(max).toHaveAccessibleName("Max");
    min!.focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(min).toHaveAttribute("aria-valuenow", "21");
    await expectNoAxeViolations(container);
  });

  it("supports centered, stops, the value indicator and vertical", async () => {
    const { container } = render(
      <>
        <Slider variant="centered" min={-50} max={50} defaultValue={-10} thumbLabels={["Balance"]} />
        <Slider step={25} stops defaultValue={50} valueIndicator formatValue={(v) => `${v}%`} thumbLabels={["Rating"]} />
        <Slider orientation="vertical" size="md" defaultValue={30} thumbLabels={["Bass"]} />
      </>,
    );
    const [balance, rating, bass] = screen.getAllByRole("slider");
    expect(balance).toHaveAttribute("aria-valuenow", "-10");
    // Five stops (0, 25, 50, 75, 100), and the indicator shows the formatted value.
    const sliders = container.querySelectorAll('[data-slot="slider"]');
    expect(sliders[1]!.querySelectorAll("span.size-1")).toHaveLength(5);
    expect(screen.getByText("50%")).toBeInTheDocument();
    expect(bass).toHaveAttribute("aria-orientation", "vertical");
    // Uncontrolled sliders keep their segments in step with the value.
    rating!.focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(rating).toHaveAttribute("aria-valuenow", "75");
    expect(screen.getByText("75%")).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  describe("end dots", () => {
    // A 200px track, reported as soon as it is observed.
    class Measured {
      callback: ResizeObserverCallback;
      constructor(callback: ResizeObserverCallback) {
        this.callback = callback;
      }
      observe() {
        this.callback([{ contentRect: { width: 200, height: 200 } } as ResizeObserverEntry], this as unknown as ResizeObserver);
      }
      unobserve() {}
      disconnect() {}
    }
    afterEach(() => vi.unstubAllGlobals());

    const dots = (slider: React.ReactElement) => {
      const { container, unmount } = render(slider);
      const shown = Array.from(container.querySelectorAll("span.size-1")).map((dot) => !dot.classList.contains("opacity-0"));
      unmount();
      return shown;
    };

    it.each(["xs", "sm", "md", "lg", "xl"] as const)("hides the dot once the handle reaches the end (%s)", (size) => {
      vi.stubGlobal("ResizeObserver", Measured);
      expect(dots(<Slider size={size} defaultValue={50} />)).toEqual([true]);
      expect(dots(<Slider size={size} defaultValue={99} />)).toEqual([false]);
      expect(dots(<Slider size={size} defaultValue={100} />)).toEqual([false]);
      expect(dots(<Slider size={size} orientation="vertical" defaultValue={100} />)).toEqual([false]);
      // Both ends, for sliders with inactive track on both sides.
      expect(dots(<Slider size={size} defaultValue={[0, 100]} />)).toEqual([false, false]);
      expect(dots(<Slider size={size} defaultValue={[0, 50]} />)).toEqual([false, true]);
      expect(dots(<Slider size={size} variant="centered" defaultValue={0} />)).toEqual([false, true]);
      expect(dots(<Slider size={size} variant="centered" defaultValue={100} />)).toEqual([true, false]);
      expect(dots(<Slider size={size} stops step={50} defaultValue={0} />)).toEqual([false, true, true]);
      expect(dots(<Slider size={size} stops step={50} defaultValue={100} />)).toEqual([true, true, false]);
    });

    it("hides it before the track is measured, as in the server render", () => {
      expect(dots(<Slider size="lg" defaultValue={100} />)).toEqual([false]);
      expect(dots(<Slider size="lg" defaultValue={40} />)).toEqual([true]);
    });
  });
});

describe("TextField", () => {
  it("labels the input and announces errors", async () => {
    const { container } = render(
      <>
        <TextField label="Email" supportingText="We never share it" />
        <TextField label="Name" variant="outlined" invalid errorText="Required" />
      </>,
    );
    expect(screen.getByRole("textbox", { name: "Email" })).toHaveAccessibleDescription("We never share it");
    const name = screen.getByRole("textbox", { name: "Name" });
    expect(name).toHaveAttribute("aria-invalid", "true");
    expect(name).toHaveAccessibleDescription("Required");
    await userEvent.type(screen.getByRole("textbox", { name: "Email" }), "a@b.co");
    expect(screen.getByRole("textbox", { name: "Email" })).toHaveValue("a@b.co");
    await expectNoAxeViolations(container);
  });

  for (const variant of ["filled", "outlined", "soft", "pill", "underlined"] as const) {
    it(`renders ${variant} variant with inside and outside labels cleanly`, async () => {
      const { container } = render(
        <>
          <TextField label="Inside" variant={variant} leadingIcon={icon} prefix="$" suffix="USD" motion="standard" />
          <TextField label="Outside" variant={variant} size="sm" labelPlacement="outside" required placeholder="Type…" />
        </>,
      );
      const roots = container.querySelectorAll('[data-slot="text-field"]');
      expect(roots[0]).toHaveAttribute("data-variant", variant);
      expect(roots[0]).toHaveAttribute("data-label-placement", "inside");
      expect(roots[0]).toHaveAttribute("data-motion", "standard");
      expect(roots[1]).toHaveAttribute("data-size", "sm");
      expect(roots[1]).toHaveAttribute("data-label-placement", "outside");
      expect(screen.getByRole("textbox", { name: "Inside" })).toBeInTheDocument();
      expect(screen.getByRole("textbox", { name: "Outside" })).toBeRequired();
      await expectNoAxeViolations(container);
    });
  }

  it("clears both uncontrolled and controlled inputs and restores focus", async () => {
    const onClear = vi.fn();
    function Controlled() {
      const [val, setVal] = React.useState("hello");
      return (
        <TextField
          label="Controlled"
          variant="soft"
          value={val}
          onChange={(e) => setVal(e.target.value)}
          clearable
          onClear={onClear}
        />
      );
    }

    const { container } = render(
      <>
        <TextField label="Uncontrolled" variant="pill" defaultValue="springs" clearable />
        <TextField label="Read only" variant="outlined" defaultValue="locked" readOnly clearable />
        <Controlled />
      </>,
    );

    // Read-only should never show a clear button
    expect(screen.getAllByRole("button", { name: "Clear" })).toHaveLength(2);

    const uncontrolled = screen.getByRole("textbox", { name: "Uncontrolled" });
    await userEvent.click(screen.getAllByRole("button", { name: "Clear" })[0]!);
    expect(uncontrolled).toHaveValue("");
    expect(uncontrolled).toHaveFocus();

    const controlled = screen.getByRole("textbox", { name: "Controlled" });
    await userEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(controlled).toHaveValue("");
    expect(controlled).toHaveFocus();
    expect(onClear).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("button", { name: "Clear" })).not.toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it("toggles password visibility automatically unless opted out", async () => {
    const { container } = render(
      <>
        <TextField label="Password" variant="soft" type="password" defaultValue="secret" />
        <TextField label="PIN" variant="outlined" type="password" passwordToggle={false} defaultValue="1234" />
      </>,
    );
    const pw = screen.getByLabelText("Password");
    expect(pw).toHaveAttribute("type", "password");
    const toggle = screen.getByRole("button", { name: "Show password" });
    expect(toggle).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(toggle);
    expect(pw).toHaveAttribute("type", "text");
    expect(screen.getByRole("button", { name: "Hide password" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getAllByRole("button")).toHaveLength(1);
    await expectNoAxeViolations(container);
  });

  it("tracks character count live with optional maxLength", async () => {
    const { container } = render(
      <TextField label="Bio" variant="soft" multiline maxLength={20} showCount supportingText="Short bio" />,
    );
    const count = container.querySelector('[data-slot="text-field-count"]');
    expect(count).toHaveTextContent("0 / 20");
    await userEvent.type(screen.getByRole("textbox", { name: "Bio" }), "Expressive");
    expect(count).toHaveTextContent("10 / 20");
    await expectNoAxeViolations(container);
  });
});

describe("Fab", () => {
  it("is named by its label or aria-label", async () => {
    const { container } = render(
      <>
        <Fab icon={icon} aria-label="Compose" />
        <Fab icon={icon} label="New chat" size="large" />
      </>,
    );
    expect(screen.getByRole("button", { name: "Compose" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "New chat" })).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });
});

describe("Chips", () => {
  it("filter chips toggle, input chips remove", async () => {
    const onRemove = vi.fn();
    const { container } = render(
      <>
        <AssistChip icon={icon}>Add to calendar</AssistChip>
        <FilterChip>Vegan</FilterChip>
        <InputChip onRemove={onRemove}>Ada</InputChip>
      </>,
    );
    const filter = screen.getByRole("button", { name: "Vegan" });
    await userEvent.click(filter);
    expect(filter).toHaveAttribute("aria-pressed", "true");
    const remove = screen.getByRole("button", { name: "Remove Ada" });
    remove.focus();
    await userEvent.keyboard("{Backspace}");
    expect(onRemove).toHaveBeenCalledTimes(1);
    await expectNoAxeViolations(container);
  });
});

describe("Navigation", () => {
  it("marks the active item as the current page", async () => {
    const { container } = render(
      <>
        <NavigationBar>
          <NavigationBarItem href="/a" icon={icon} label="Home" active badge />
          <NavigationBarItem href="/b" icon={icon} label="Inbox" badge={3} />
        </NavigationBar>
        <NavigationRail aria-label="Sections" expanded>
          <NavigationRailItem href="/c" icon={icon} label="Files" active />
        </NavigationRail>
      </>,
    );
    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Inbox" })).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("navigation", { name: "Sections" })).toHaveAttribute("data-expanded");
    await expectNoAxeViolations(container);
  });
});

describe("TopAppBar", () => {
  it("renders a heading and follows the scrolled prop", async () => {
    const { container } = render(<TopAppBar title="Inbox" subtitle="3 unread" variant="medium" scrolled />);
    expect(screen.getByRole("heading", { name: "Inbox" })).toBeInTheDocument();
    expect(container.querySelector("header")).toHaveAttribute("data-scrolled");
    await expectNoAxeViolations(container);
  });
});

describe("Progress", () => {
  it("exposes progressbar values, and none when indeterminate", async () => {
    const { container } = render(
      <>
        <LinearProgress aria-label="Upload" value={40} wavy />
        <CircularProgress aria-label="Loading" value={null} />
      </>,
    );
    expect(screen.getByRole("progressbar", { name: "Upload" })).toHaveAttribute("aria-valuenow", "40");
    expect(screen.getByRole("progressbar", { name: "Loading" })).not.toHaveAttribute("aria-valuenow");
    await expectNoAxeViolations(container);
  });
});

describe("Tooltip", () => {
  it("shows on keyboard focus", async () => {
    render(
      <Tooltip content="Add item">
        <button type="button" aria-label="Add">+</button>
      </Tooltip>,
    );
    await userEvent.tab();
    expect(await screen.findByText("Add item")).toBeInTheDocument();
  });
});

describe("Snackbar", () => {
  function Trigger({ onUndo }: { onUndo: () => void }) {
    const snackbar = useSnackbar();
    return (
      <button type="button" onClick={() => snackbar.show({ message: "Photo deleted", action: { label: "Undo", onClick: onUndo } })}>
        Delete
      </button>
    );
  }

  it("closes once after an action and once after a timeout", async () => {
    const onClose = vi.fn();
    function Show() {
      const snackbar = useSnackbar();
      return (
        <button onClick={() => snackbar.show({ message: "Saved", onClose, timeout: 250, action: { label: "Undo", onClick: vi.fn() } })}>
          Save
        </button>
      );
    }

    render(<SnackbarProvider><Show /></SnackbarProvider>);
    const save = screen.getByRole("button", { name: "Save" });
    await userEvent.click(save);
    await userEvent.click(await screen.findByRole("button", { name: "Undo" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    await userEvent.click(save);
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(2));
  });

  it("shows a message with a working action", async () => {
    const onUndo = vi.fn();
    render(
      <SnackbarProvider>
        <Trigger onUndo={onUndo} />
      </SnackbarProvider>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    // Base UI also mirrors the message into a live region for screen readers.
    expect((await screen.findAllByText("Photo deleted")).length).toBeGreaterThan(0);
    await act(async () => {
      await userEvent.click(screen.getByRole("button", { name: "Undo" }));
    });
    expect(onUndo).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole("button", { name: "Undo" })).not.toBeInTheDocument());
  });
});
