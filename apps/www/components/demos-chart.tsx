"use client";

import * as React from "react";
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
import { ConnectedButton, ConnectedButtonGroup } from "@/registry/components/button-group";

const revenueConfig: ChartConfig = {
  revenue: { label: "Revenue", color: "primary", shape: "circle" },
  expenses: { label: "Expenses", color: "tertiary", shape: "clover-4" },
  target: { label: "Target", color: "secondary", shape: "diamond", dashed: true },
};

const monthlyData = [
  { month: "Jan", revenue: 28400, expenses: 17200, target: 26000 },
  { month: "Feb", revenue: 32600, expenses: 18900, target: 29000 },
  { month: "Mar", revenue: 30100, expenses: 18100, target: 31000 },
  { month: "Apr", revenue: 39800, expenses: 21400, target: 34000 },
  { month: "May", revenue: 44200, expenses: 23100, target: 38000 },
  { month: "Jun", revenue: 51600, expenses: 24900, target: 42000 },
];

const channelConfig: ChartConfig = {
  desktop: { label: "Desktop", color: "primary", shape: "cookie-4" },
  mobile: { label: "Mobile", color: "tertiary", shape: "flower" },
};

const trafficData = [
  { day: "Mon", desktop: 420, mobile: 310 },
  { day: "Tue", desktop: 510, mobile: 390 },
  { day: "Wed", desktop: 480, mobile: 460 },
  { day: "Thu", desktop: 620, mobile: 520 },
  { day: "Fri", desktop: 580, mobile: 490 },
];

const sourceConfig: ChartConfig = {
  organic: { label: "Organic", color: "primary", shape: "flower" },
  direct: { label: "Direct", color: "tertiary", shape: "clover-4" },
  referral: { label: "Referral", color: "secondary", shape: "cookie-4" },
  social: { label: "Social", shape: "diamond" },
};

const sourceSlices = [
  { key: "organic", name: "Organic", value: 4620 },
  { key: "direct", name: "Direct", value: 2840 },
  { key: "referral", name: "Referral", value: 1690 },
  { key: "social", name: "Social", value: 980 },
];

const sparkMetrics = [
  {
    label: "Active seats",
    value: "4,820",
    delta: "+14.2%",
    variant: "area" as const,
    color: "primary" as const,
    data: [3420, 3680, 3590, 3910, 4180, 4490, 4820],
    labels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  },
  {
    label: "Median latency",
    value: "84 ms",
    delta: "-11.6%",
    variant: "line" as const,
    color: "tertiary" as const,
    data: [112, 104, 108, 96, 91, 88, 84],
    labels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  },
  {
    label: "Deployments",
    value: "126",
    delta: "+22.0%",
    variant: "bar" as const,
    color: "secondary" as const,
    data: [12, 18, 15, 22, 19, 16, 24],
    labels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  },
];

const usd = (n: number) => `$${n.toLocaleString("en-US")}`;
const usdAxis = (n: number) => (n === 0 ? "$0" : `$${Math.round(n / 1000)}K`);

export function ChartDemo() {
  const [trendMode, setTrendMode] = React.useState<"area" | "stacked" | "line">("area");
  const [barMode, setBarMode] = React.useState<"grouped" | "stacked" | "horizontal">("grouped");
  const [ringMode, setRingMode] = React.useState<"donut" | "pie">("donut");

  return (
    <div className="flex w-full flex-col gap-6">
      {/* 1. Primary interactive Area / Stacked Area / Line chart */}
      <Chart config={revenueConfig} variant="outlined" valueFormatter={usd}>
        <ChartHeader>
          <div className="flex flex-col gap-0.5">
            <ChartTitle>Revenue vs. expenses</ChartTitle>
            <ChartDescription>Toggle series below or scrub with arrow keys.</ChartDescription>
          </div>
          <ChartActions>
            <ConnectedButtonGroup
              aria-label="Trend style"
              size="sm"
              value={[trendMode]}
              onValueChange={(next) => {
                const pick = next[0] as "area" | "stacked" | "line" | undefined;
                if (pick) setTrendMode(pick);
              }}
            >
              <ConnectedButton value="area">Area</ConnectedButton>
              <ConnectedButton value="stacked">Stacked</ConnectedButton>
              <ConnectedButton value="line">Line</ConnectedButton>
            </ConnectedButtonGroup>
          </ChartActions>
        </ChartHeader>

        <ChartLegend
          keys={trendMode === "line" ? ["revenue", "expenses", "target"] : ["revenue", "expenses"]}
          marker={trendMode === "line" ? "line" : "shape"}
        />

        {trendMode === "line" ? (
          <LineChart
            data={monthlyData}
            index="month"
            series={["revenue", "expenses", "target"]}
            showDots
            marker="shape"
            yAxisFormatter={usdAxis}
            aria-label="Monthly revenue, expenses and target"
          />
        ) : (
          <AreaChart
            data={monthlyData}
            index="month"
            series={["revenue", "expenses"]}
            stacked={trendMode === "stacked"}
            yAxisFormatter={usdAxis}
            aria-label="Monthly revenue and expenses"
          />
        )}
      </Chart>

      {/* 2. Bar chart & Donut/Pie side by side */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Chart config={channelConfig} variant="outlined" className="lg:col-span-7">
          <ChartHeader>
            <div className="flex flex-col gap-0.5">
              <ChartTitle>Weekly sessions</ChartTitle>
              <ChartDescription>Grouped, stacked or horizontal pill-capped bars.</ChartDescription>
            </div>
            <ChartActions>
              <ConnectedButtonGroup
                aria-label="Bar layout"
                size="sm"
                value={[barMode]}
                onValueChange={(next) => {
                  const pick = next[0] as "grouped" | "stacked" | "horizontal" | undefined;
                  if (pick) setBarMode(pick);
                }}
              >
                <ConnectedButton value="grouped">Grouped</ConnectedButton>
                <ConnectedButton value="stacked">Stacked</ConnectedButton>
                <ConnectedButton value="horizontal">Horizontal</ConnectedButton>
              </ConnectedButtonGroup>
            </ChartActions>
          </ChartHeader>
          <ChartLegend />
          <BarChart
            data={trafficData}
            index="day"
            layout={barMode === "horizontal" ? "horizontal" : "vertical"}
            stacked={barMode === "stacked"}
            showValues={barMode === "horizontal"}
            height={232}
            aria-label="Weekly sessions by device"
          />
        </Chart>

        <Chart config={sourceConfig} variant="outlined" className="lg:col-span-5">
          <ChartHeader>
            <div className="flex flex-col gap-0.5">
              <ChartTitle>Acquisition mix</ChartTitle>
              <ChartDescription>Gapped rounded segments with live center readout.</ChartDescription>
            </div>
            <ChartActions>
              <ConnectedButtonGroup
                aria-label="Ring style"
                size="sm"
                value={[ringMode]}
                onValueChange={(next) => {
                  const pick = next[0] as "donut" | "pie" | undefined;
                  if (pick) setRingMode(pick);
                }}
              >
                <ConnectedButton value="donut">Donut</ConnectedButton>
                <ConnectedButton value="pie">Pie</ConnectedButton>
              </ConnectedButtonGroup>
            </ChartActions>
          </ChartHeader>
          <div className="flex flex-1 flex-col items-center justify-center gap-4">
            <DonutChart
              data={sourceSlices}
              variant={ringMode}
              size={208}
              centerLabel="Visits"
              aria-label="Traffic acquisition mix"
            />
            <ChartLegend align="center" />
          </div>
        </Chart>
      </div>

      {/* 3. Inline Sparklines */}
      <div className="grid gap-4 sm:grid-cols-3">
        {sparkMetrics.map((metric) => (
          <div
            key={metric.label}
            className="flex flex-col gap-3 rounded-shape-large bg-surface-container-low p-4"
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-label-medium text-on-surface-variant">{metric.label}</span>
              <span className="rounded-shape-full bg-secondary-container px-2 py-0.5 text-label-small text-on-secondary-container tabular-nums">
                {metric.delta}
              </span>
            </div>
            <div className="text-headline-small text-on-surface tabular-nums">{metric.value}</div>
            <Sparkline
              data={metric.data}
              labels={metric.labels}
              variant={metric.variant}
              color={metric.color}
              height={42}
              interactive
              aria-label={`${metric.label} 7-day trend`}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
