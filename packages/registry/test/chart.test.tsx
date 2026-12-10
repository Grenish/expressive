import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import {
  AreaChart,
  BarChart,
  Chart,
  ChartActions,
  ChartDescription,
  ChartHeader,
  ChartLegend,
  ChartTitle,
  DonutChart,
  LineChart,
  Sparkline,
  type ChartConfig,
} from "@/registry/components/chart";

async function expectNoAxeViolations(container: Element) {
  const result = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
  expect(result.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
}

const revenueConfig: ChartConfig = {
  revenue: { label: "Revenue", color: "primary", shape: "circle" },
  expenses: { label: "Expenses", color: "tertiary", shape: "clover-4" },
};

const monthlyData = [
  { month: "Jan", revenue: 18400, expenses: 11200 },
  { month: "Feb", revenue: 24100, expenses: 13800 },
  { month: "Mar", revenue: 21900, expenses: 12900 },
  { month: "Apr", revenue: 31200, expenses: 16400 },
];

describe("Chart", () => {
  it("renders AreaChart with title, screen-reader table, keyboard scrubbing and zero axe violations", async () => {
    const onPointClick = vi.fn();
    const { container } = render(
      <Chart config={revenueConfig} variant="outlined" valueFormatter={(v) => `$${v.toLocaleString("en-US")}`}>
        <ChartHeader>
          <div>
            <ChartTitle>Monthly revenue</ChartTitle>
            <ChartDescription>Jan – Apr 2026</ChartDescription>
          </div>
          <ChartActions>
            <ChartLegend />
          </ChartActions>
        </ChartHeader>
        <AreaChart data={monthlyData} index="month" onPointClick={onPointClick} aria-label="Monthly revenue chart" />
      </Chart>,
    );

    // Figure is automatically labelled by ChartTitle
    expect(screen.getByRole("figure", { name: "Monthly revenue" })).toBeInTheDocument();

    // Screen-reader table exposes exact formatted values
    const table = screen.getByRole("table", { name: "Monthly revenue chart" });
    expect(table).toHaveTextContent("$18,400");
    expect(table).toHaveTextContent("$31,200");

    // Keyboard navigation scrubs across data points and shows tooltip + triggers onPointClick
    const plot = screen.getByRole("group", { name: /Monthly revenue chart/i });
    plot.focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(container.querySelector('[data-slot="chart-tooltip"]')).toHaveTextContent("Jan");
    expect(container.querySelector('[data-slot="chart-tooltip"]')).toHaveTextContent("$18,400");

    await userEvent.keyboard("{ArrowRight}");
    expect(container.querySelector('[data-slot="chart-tooltip"]')).toHaveTextContent("Feb");

    await userEvent.keyboard("{End}");
    expect(container.querySelector('[data-slot="chart-tooltip"]')).toHaveTextContent("Apr");
    await userEvent.keyboard("{Enter}");
    expect(onPointClick).toHaveBeenCalledWith(monthlyData[3], 3);

    await userEvent.keyboard("{Escape}");
    expect(container.querySelector('[data-slot="chart-tooltip"]')).not.toBeInTheDocument();

    await expectNoAxeViolations(container);
  });

  it("toggles series via interactive ChartLegend and supports resetting when all are hidden", async () => {
    const onHiddenSeriesChange = vi.fn();
    const { container } = render(
      <Chart config={revenueConfig} onHiddenSeriesChange={onHiddenSeriesChange}>
        <ChartLegend />
        <LineChart data={monthlyData} index="month" showDots marker="shape" aria-label="Revenue trend" />
      </Chart>,
    );

    const revBtn = screen.getByRole("button", { name: "Revenue" });
    const expBtn = screen.getByRole("button", { name: "Expenses" });
    expect(revBtn).toHaveAttribute("aria-pressed", "true");
    expect(expBtn).toHaveAttribute("aria-pressed", "true");

    await userEvent.click(revBtn);
    expect(revBtn).toHaveAttribute("aria-pressed", "false");
    expect(onHiddenSeriesChange).toHaveBeenLastCalledWith(["revenue"]);

    await userEvent.click(expBtn);
    expect(screen.getByText("All series are hidden")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Show all series" }));
    expect(revBtn).toHaveAttribute("aria-pressed", "true");
    expect(expBtn).toHaveAttribute("aria-pressed", "true");
    expect(onHiddenSeriesChange).toHaveBeenLastCalledWith([]);

    await expectNoAxeViolations(container);
  });

  it("supports controlled hiddenSeries on stacked BarChart and horizontal BarChart with negative values", async () => {
    const negData = [
      { quarter: "Q1", revenue: 120, expenses: -45 },
      { quarter: "Q2", revenue: 180, expenses: -60 },
    ];
    const { container, rerender } = render(
      <Chart config={revenueConfig} hiddenSeries={[]} variant="filled">
        <BarChart data={negData} index="quarter" stacked showValues aria-label="Quarterly cashflow" />
      </Chart>,
    );
    expect(screen.getByRole("table", { name: "Quarterly cashflow" })).toHaveTextContent("-45");
    await expectNoAxeViolations(container);

    rerender(
      <Chart config={revenueConfig} hiddenSeries={["expenses"]}>
        <BarChart data={negData} index="quarter" layout="horizontal" showValues aria-label="Horizontal revenue" />
      </Chart>,
    );
    const plot = screen.getByRole("group", { name: /Horizontal revenue/i });
    plot.focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(container.querySelector('[data-slot="chart-tooltip"]')).toHaveTextContent("Q1");
    await expectNoAxeViolations(container);
  });

  it("renders DonutChart and pie variant with keyboard slice cycling, legend filtering and dynamic center readout", async () => {
    const onSliceClick = vi.fn();
    const channelConfig: ChartConfig = {
      organic: { label: "Organic", color: "primary", shape: "flower" },
      direct: { label: "Direct", color: "tertiary", shape: "clover-4" },
      referral: { label: "Referral", color: "secondary", shape: "cookie-4" },
    };
    const slices = [
      { key: "organic", name: "Organic", value: 60 },
      { key: "direct", name: "Direct", value: 25 },
      { key: "referral", name: "Referral", value: 15 },
    ];

    const { container } = render(
      <Chart config={channelConfig}>
        <DonutChart
          data={slices}
          centerLabel="Total visits"
          onSliceClick={onSliceClick}
          aria-label="Traffic channels"
        />
        <ChartLegend align="center" />
      </Chart>,
    );

    // At rest, donut center displays total
    expect(container.querySelector('[data-slot="donut-center"]')).toHaveTextContent("100");
    expect(container.querySelector('[data-slot="donut-center"]')).toHaveTextContent("Total visits");

    // ArrowRight selects first slice and updates center readout dynamically
    const plot = screen.getByRole("group", { name: /Traffic channels/i });
    plot.focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(container.querySelector('[data-slot="donut-center"]')).toHaveTextContent("60");
    expect(container.querySelector('[data-slot="donut-center"]')).toHaveTextContent("Organic · 60%");

    await userEvent.keyboard("{Enter}");
    expect(onSliceClick).toHaveBeenCalledWith(slices[0], 0);

    // Hiding a slice via legend recalculates total
    await userEvent.click(screen.getByRole("button", { name: "Referral" }));
    expect(container.querySelector('[data-slot="donut-center"]')).toHaveTextContent("85");

    await expectNoAxeViolations(container);
  });

  it("renders Sparkline in area, line and bar variants with optional interactive scrubbing", async () => {
    const { container } = render(
      <div>
        <Sparkline data={[12, 18, 15, 24, 30]} aria-label="Weekly signups" />
        <Sparkline
          data={[4, 7, 5, 11]}
          labels={["Mon", "Tue", "Wed", "Thu"]}
          variant="bar"
          color="tertiary"
          interactive
          aria-label="Daily builds"
        />
        <Sparkline data={[8, 8, 8]} variant="line" color="secondary" aria-label="Flat metric" />
      </div>,
    );

    expect(screen.getByRole("img", { name: "Weekly signups" })).toBeInTheDocument();
    const interactive = screen.getByRole("group", { name: "Daily builds" });
    interactive.focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(container.querySelector('[data-slot="sparkline-tooltip"]')).toHaveTextContent("Mon: 4");

    await expectNoAxeViolations(container);
  });

  it("handles empty datasets and single-point series cleanly", async () => {
    const { container } = render(
      <Chart config={revenueConfig}>
        <AreaChart data={[]} index="month" emptyText="Nothing recorded yet" aria-label="Empty chart" />
        <LineChart data={[{ month: "Only", revenue: 42, expenses: 12 }]} index="month" aria-label="Single point" />
        <DonutChart data={[{ name: "Solo", value: 100 }]} variant="pie" aria-label="Single slice pie" />
      </Chart>,
    );

    expect(screen.getByText("Nothing recorded yet")).toBeInTheDocument();
    expect(screen.getByRole("table", { name: "Single point" })).toHaveTextContent("42");
    expect(screen.getByRole("table", { name: "Single slice pie" })).toHaveTextContent("100%");
    await expectNoAxeViolations(container);
  });
});
