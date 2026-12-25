import * as React from "react";
import axe from "axe-core";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Carousel, CarouselItem, type CarouselProps } from "@/registry/components/carousel";

/*
 * jsdom has no layout, so the row gets a width and scrolling here. 700px fits
 * two large items and a small one: six items rest at five stops, and the last
 * two share the end.
 */
let width = 700;
const resizes = new Set<() => void>();
const row = () => document.querySelector<HTMLElement>('[data-slot="carousel-viewport"]')!;
const dots = () => within(screen.getByRole("group", { name: "Choose a slide" })).getAllByRole("button");
const active = () => dots().find((dot) => dot.getAttribute("aria-current") === "true")?.getAttribute("aria-label");
const frames = () => act(() => new Promise((resolve) => setTimeout(resolve, 50)));

/** Someone scrolls the row. */
async function scrollTo(left: number) {
  row().scrollLeft = left;
  fireEvent.scroll(row());
  await frames();
}

/** The browser puts a resized row where it sees fit, before anyone is told about its size. */
async function resizeTo(next: number, scrollLeft: number) {
  width = next;
  row().scrollLeft = scrollLeft;
  fireEvent.scroll(row());
  act(() => resizes.forEach((resize) => resize()));
  await frames();
}

beforeEach(() => {
  width = 700;
  vi.spyOn(Element.prototype, "clientWidth", "get").mockImplementation(() => width);
  Element.prototype.scrollTo = function (this: Element, options?: unknown) {
    this.scrollLeft = (options as ScrollToOptions).left!;
    fireEvent.scroll(this);
  } as typeof Element.prototype.scrollTo;
  vi.stubGlobal("ResizeObserver", class {
    callback: () => void;
    constructor(callback: () => void) {
      this.callback = callback;
    }
    observe() {
      resizes.add(this.callback);
    }
    disconnect() {
      resizes.delete(this.callback);
    }
  });
  // Reduced motion: the row jumps instead of gliding.
  vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  resizes.clear();
});

const cities = ["Lisbon", "Kyoto", "Reykjavík", "Oaxaca", "Tbilisi", "Hobart"];
const Trips = (props: Partial<CarouselProps>) => (
  <Carousel aria-label="Trips" indicators {...props}>
    {cities.map((city) => (
      <CarouselItem key={city} label={city}>
        <a href={`#${city}`}>{city}</a>
      </CarouselItem>
    ))}
  </Carousel>
);

describe("Carousel indicators", () => {
  it("shows a dot for each place the row rests", async () => {
    const { container } = render(<Trips />);
    expect(dots().map((dot) => dot.getAttribute("aria-label"))).toEqual(["1 of 6", "2 of 6", "3 of 6", "4 of 6", "6 of 6"]);
    expect(active()).toBe("1 of 6");
    const result = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
    expect(result.violations.map((v) => v.id)).toEqual([]);
  });

  it("are off unless asked for, and gone when there's nowhere to go", () => {
    const { rerender } = render(<Trips indicators={false} />);
    expect(screen.queryByRole("group", { name: "Choose a slide" })).toBeNull();
    rerender(
      <Carousel aria-label="Trips" indicators>
        <CarouselItem>Lisbon</CarouselItem>
      </Carousel>,
    );
    expect(screen.queryByRole("group", { name: "Choose a slide" })).toBeNull();
  });

  it("take translated names, and work without the buttons", () => {
    render(<Trips controls={false} indicators="start" labels={{ indicators: "Bild wählen", slide: (index, count) => `${index + 1} von ${count}` }} />);
    expect(within(screen.getByRole("group", { name: "Bild wählen" })).getByRole("button", { name: "2 von 6" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Next" })).toBeNull();
  });

  it("jump to their slide and follow the row", async () => {
    render(<Trips />);
    await userEvent.click(dots()[2]!);
    expect(row().scrollLeft).toBe(644);
    expect(active()).toBe("3 of 6");
    await scrollTo(310);
    expect(active()).toBe("2 of 6");
  });
});

describe("Carousel value", () => {
  it("starts at defaultValue without reporting it", async () => {
    const onValueChange = vi.fn();
    render(<Trips defaultValue={2} onValueChange={onValueChange} />);
    await frames();
    expect(row().scrollLeft).toBe(644);
    expect(active()).toBe("3 of 6");
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("reports what the buttons, the dots, scrolling and Tab bring into focus, once each", async () => {
    const onValueChange = vi.fn();
    render(<Trips onValueChange={onValueChange} />);
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    await userEvent.click(dots().at(-1)!);
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
    await scrollTo(330);
    await scrollTo(322);
    act(() => screen.getByRole("link", { name: "Oaxaca" }).focus());
    await frames();
    expect(onValueChange.mock.calls).toEqual([[1], [5], [1], [3]]);
  });

  it("moves the row when `value` changes, without reporting it back", async () => {
    const onValueChange = vi.fn();
    const { rerender } = render(<Trips value={0} onValueChange={onValueChange} />);
    rerender(<Trips value={3} onValueChange={onValueChange} />);
    await frames();
    expect(row().scrollLeft).toBe(966);
    // The last two share the end of the row, and 4 isn't corrected to 5.
    rerender(<Trips value={4} onValueChange={onValueChange} />);
    await frames();
    expect(row().scrollLeft).toBe(1224);
    expect(active()).toBe("6 of 6");
    // Out of range is the end.
    rerender(<Trips value={40} onValueChange={onValueChange} />);
    await frames();
    expect(row().scrollLeft).toBe(1224);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("stays in step when controlled", async () => {
    function Controlled() {
      const [value, setValue] = React.useState(1);
      return (
        <>
          <output>{cities[value]}</output>
          <button onClick={() => setValue(0)}>Back to the start</button>
          <Trips value={value} onValueChange={setValue} />
        </>
      );
    }
    render(<Controlled />);
    await scrollTo(966);
    expect(screen.getByRole("status")).toHaveTextContent("Oaxaca");
    await userEvent.click(screen.getByRole("button", { name: "Back to the start" }));
    await waitFor(() => expect(row().scrollLeft).toBe(0));
    expect(active()).toBe("1 of 6");
  });

  it("keeps its item, silently, when the row is resized or hidden", async () => {
    const onValueChange = vi.fn();
    render(<Trips defaultValue={3} onValueChange={onValueChange} />);
    await resizeTo(360, 1500);
    expect(active()).toBe("4 of 6");
    expect(row().scrollLeft).toBe(912);
    // Hidden, it loses its place.
    await resizeTo(0, 0);
    await resizeTo(700, 0);
    expect(row().scrollLeft).toBe(966);
    expect(active()).toBe("4 of 6");
    expect(onValueChange).not.toHaveBeenCalled();
  });
});
