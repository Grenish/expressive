import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { AnalyticsDashboardBlock, type DashboardData } from "@/registry/components/blocks/analytics-dashboard";

async function expectNoAxeViolations(container: Element) {
  const result = await axe.run(container, {
    rules: {
      "color-contrast": { enabled: false },
      // jsdom has no container queries, so the compact navigation bar and the rail
      // (which share a label, and never show together in a browser) are both rendered.
      "landmark-unique": { enabled: false },
    },
  });
  expect(result.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
}

function orderRows() {
  const table = screen.getByRole("table", { name: /Recent orders/ });
  // Skip the header row.
  return within(table).getAllByRole("row").slice(1);
}

describe("AnalyticsDashboardBlock", () => {
  it("renders the overview with KPIs, charts and orders, without axe violations", async () => {
    const { container } = render(<AnalyticsDashboardBlock />);

    expect(screen.getByRole("heading", { level: 2, name: "Overview" })).toBeInTheDocument();
    for (const label of ["Revenue", "Active users", "Conversion rate", "Avg. order value"]) {
      expect(screen.getByRole("region", { name: label })).toBeInTheDocument();
    }
    expect(screen.getByRole("heading", { name: "Sessions by device" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Channels" })).toBeInTheDocument();
    expect(orderRows()).toHaveLength(8);

    await expectNoAxeViolations(container);
  });

  it("switches the range, asking getData for the new numbers", async () => {
    const onRangeChange = vi.fn();
    const getData = vi.fn((range: string): DashboardData => ({
      kpis: [{ id: "revenue", label: "Revenue", value: range === "7d" ? "$7K" : "$30K", delta: 0.1, trend: [1, 2, 3] }],
      revenue: [
        { label: "Dec 11", revenue: 1, previous: 1 },
        { label: "Dec 12", revenue: 2, previous: 1 },
      ],
      devices: [{ key: "mobile", name: "Mobile", value: 10 }],
      channels: [{ channel: "Organic", new: 4, returning: 2 }],
      orders: [],
    }));
    render(<AnalyticsDashboardBlock getData={getData} onRangeChange={onRangeChange} />);

    const revenue = screen.getByRole("region", { name: "Revenue" });
    expect(within(revenue).getByText("$30K")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "7D" }));
    expect(onRangeChange).toHaveBeenCalledWith("7d");
    expect(getData).toHaveBeenLastCalledWith("7d");
    expect(within(revenue).getByText("$7K")).toBeInTheDocument();
    expect(screen.getByText(/compared with the previous 7 days/)).toBeInTheDocument();
  });

  it("filters and sorts the orders table", async () => {
    render(<AnalyticsDashboardBlock />);

    // Newest first by default.
    expect(within(orderRows()[0]!).getByText("Mira Okafor")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /Amount/ }));
    expect(within(orderRows()[0]!).getByText("Tomás Rivera")).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: /Amount/ })).toHaveAttribute("aria-sort", "descending");

    await userEvent.click(screen.getByRole("button", { name: /Amount/ }));
    expect(within(orderRows()[0]!).getByText("Leo Martins")).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: /Amount/ })).toHaveAttribute("aria-sort", "ascending");

    await userEvent.type(screen.getByRole("textbox", { name: "Search orders" }), "refund");
    expect(orderRows()).toHaveLength(1);
    expect(screen.getByText("1 of 8 orders")).toBeInTheDocument();

    await userEvent.clear(screen.getByRole("textbox", { name: "Search orders" }));
    await userEvent.type(screen.getByRole("textbox", { name: "Search orders" }), "nobody");
    expect(screen.getByText(/No orders match/)).toBeInTheDocument();
  });

  it("navigates, toggles the rail and hands exports to onExport", async () => {
    const onNavigate = vi.fn();
    const onExport = vi.fn();
    render(<AnalyticsDashboardBlock onNavigate={onNavigate} onExport={onExport} />);

    const rail = screen.getAllByRole("navigation", { name: "Expressive navigation" })[0]!;
    await userEvent.click(within(rail).getByRole("button", { name: /Reports/ }));
    expect(onNavigate).toHaveBeenCalledWith("reports");
    expect(within(rail).getByRole("button", { name: /Reports/ })).toHaveAttribute("aria-current", "page");

    // jsdom measures a zero width, so the rail starts collapsed.
    const toggle = screen.getByRole("button", { name: "Expand navigation" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(toggle);
    expect(screen.getByRole("button", { name: "Collapse navigation" })).toHaveAttribute("aria-expanded", "true");

    await userEvent.click(screen.getByRole("button", { name: "Export" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Orders as CSV" }));
    expect(onExport).toHaveBeenCalledWith("orders", "30d");
  });
});
