import * as React from "react";
import axe from "axe-core";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ImageGeneration, type ImageGenerationProps } from "@/registry/components/image-generation";

async function expectNoAxeViolations(container: Element) {
  const result = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
  expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(", ")}`)).toEqual([]);
}

const root = () => document.querySelector<HTMLElement>("[data-slot=image-generation]")!;
const noise = () => document.querySelector<HTMLElement>("[data-slot=image-generation-noise]");
const images = () => [...document.querySelectorAll("img")];
const urls = () => images().map((img) => img.getAttribute("src"));
const load = (src: string) => fireEvent.load(images().find((img) => img.getAttribute("src") === src)!);

beforeAll(() => {
  // jsdom has no canvas, so the noise stays blank here.
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("ImageGeneration", () => {
  it("shows a percentage with progress and the elapsed time without it", () => {
    vi.useFakeTimers();
    const { rerender } = render(<ImageGeneration status="generating" progress={12 / 28} />);
    expect(root()).toHaveAttribute("aria-busy", "true");
    expect(screen.getByText("43%")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "43");

    rerender(<ImageGeneration status="generating" />);
    act(() => { vi.advanceTimersByTime(65_300); });
    expect(screen.getByText("1:05")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).not.toHaveAttribute("aria-valuenow");
  });

  it("keeps each partial image up until the next has loaded, with less noise every time", () => {
    const { rerender } = render(<ImageGeneration status="generating" />);
    expect(noise()).toHaveStyle({ opacity: "1" });

    rerender(<ImageGeneration status="generating" previewSrc="/a.jpg" />);
    expect(images()[0]).toHaveStyle({ opacity: "0" });
    load("/a.jpg");
    expect(images()[0]).toHaveStyle({ opacity: "1" });
    const first = Number(noise()!.style.opacity);
    expect(first).toBeLessThan(1);

    const shown = images()[0];
    rerender(<ImageGeneration status="generating" previewSrc="/b.jpg" />);
    expect(urls()).toEqual(["/a.jpg", "/b.jpg"]);
    expect(images()[0]).toBe(shown);
    expect(images()[0]).toHaveStyle({ opacity: "1" });
    load("/b.jpg");
    expect(Number(noise()!.style.opacity)).toBeLessThan(first);
    // Nothing is announced as the image until it is finished.
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("clears to the finished image, then drops the noise and the last partial", async () => {
    vi.useFakeTimers();
    const { rerender } = render(<ImageGeneration status="generating" previewSrc="/a.jpg" src="/final.jpg" alt="A lighthouse" />);
    load("/a.jpg");
    rerender(<ImageGeneration status="done" previewSrc="/a.jpg" src="/final.jpg" alt="A lighthouse" />);
    expect(screen.queryByRole("img", { name: "A lighthouse" })).not.toBeInTheDocument();
    load("/final.jpg");
    expect(screen.getByRole("img", { name: "A lighthouse" })).toHaveAttribute("src", "/final.jpg");
    expect(noise()).toHaveStyle({ opacity: "0" });
    act(() => { vi.advanceTimersByTime(1500); });
    expect(noise()).toBeNull();
    expect(urls()).toEqual(["/final.jpg"]);
    expect(screen.getByRole("status")).toHaveTextContent("Image ready");
  });

  it("shows an image that is already done at once", async () => {
    const { container } = render(<ImageGeneration status="done" src="/final.jpg" alt="A lighthouse" onRetry={() => {}} downloadName="a.jpg" />);
    expect(screen.getByRole("img", { name: "A lighthouse" })).toBeInTheDocument();
    expect(noise()).toBeNull();
    expect(screen.getByRole("button", { name: "Regenerate" })).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it("cancels and tries again, handing focus to the button that takes over", async () => {
    const user = userEvent.setup();
    function Example() {
      const [status, setStatus] = React.useState<ImageGenerationProps["status"]>("queued");
      return <ImageGeneration status={status} label="2nd in line" onCancel={() => setStatus("canceled")} onRetry={() => setStatus("generating")} />;
    }
    const { container } = render(<Example />);
    expect(screen.getByText("2nd in line")).toBeInTheDocument();
    await expectNoAxeViolations(container);
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("status")).toHaveTextContent("Image canceled");
    expect(root()).toHaveAttribute("aria-busy", "false");
    expect(screen.getByRole("button", { name: "Try again" })).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("status")).toHaveTextContent("Generating image");
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
  });

  it("covers the last image with noise again when a new run starts", () => {
    const { rerender } = render(<ImageGeneration status="done" src="/one.jpg" alt="One" />);
    rerender(<ImageGeneration status="generating" src="/one.jpg" alt="One" />);
    expect(noise()).toHaveStyle({ opacity: "1" });
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    // The same URL can come back, for example from a cache.
    rerender(<ImageGeneration status="done" src="/one.jpg" alt="One" />);
    fireEvent.load(images().at(-1)!);
    expect(screen.getByRole("img", { name: "One" })).toBeInTheDocument();
  });

  it("explains an error and an image that doesn't load", async () => {
    const { container, rerender } = render(<ImageGeneration status="error" error="This prompt was blocked." onRetry={() => {}} />);
    expect(screen.getByRole("status")).toHaveTextContent("This prompt was blocked.");
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
    await expectNoAxeViolations(container);

    rerender(<ImageGeneration status="done" src="/missing.jpg" alt="Gone" onRetry={() => {}} />);
    fireEvent.error(images()[0]!);
    expect(screen.getByRole("status")).toHaveTextContent("The image couldn't be loaded.");
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("ignores a partial image that doesn't load", () => {
    render(<ImageGeneration status="generating" previewSrc="/broken.jpg" />);
    fireEvent.error(images()[0]!);
    expect(images()).toHaveLength(0);
    expect(screen.getByRole("status")).toHaveTextContent("Generating image");
  });

  it("downloads the file under its name, or opens it when the host blocks that", async () => {
    const user = userEvent.setup();
    const clicked: Array<{ href: string; download: string; target: string }> = [];
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      clicked.push({ href: this.href, download: this.download, target: this.target });
    });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce({ ok: true, blob: async () => new Blob(["x"]) }).mockRejectedValueOnce(new TypeError("blocked")));
    URL.createObjectURL = vi.fn(() => "blob:image");
    URL.revokeObjectURL = vi.fn();
    render(<ImageGeneration status="done" src="https://example.com/a.jpg" alt="A" downloadName="lighthouse.jpg" />);
    const button = screen.getByRole("button", { name: "Download" });
    await user.click(button);
    await waitFor(() => expect(clicked).toEqual([{ href: "blob:image", download: "lighthouse.jpg", target: "" }]));
    await waitFor(() => expect(button).toBeEnabled());
    await user.click(button);
    await waitFor(() => expect(clicked[1]).toEqual({ href: "https://example.com/a.jpg", download: "", target: "_blank" }));
    click.mockRestore();
  });
});
