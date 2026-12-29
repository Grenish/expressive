import { type BlockDoc, className } from "./types";

export const analyticsDashboard: BlockDoc = {
  overview:
    "Analytics dashboard is an app shell for metrics, charts and recent orders. It switches between a bottom navigation bar, a collapsed rail and an expanded rail based on its own width. Use it when you need a single overview page with KPIs, period comparisons and tabular data. If you need user preferences use [Settings](/blocks/settings), and if you need to browse files use [File manager](/blocks/file-manager).",
  features: [
    "Switch between 7, 30 and 90 day ranges. All KPIs, charts and comparisons update together.",
    "Read four KPI cards with sparklines and period-over-period percentage changes.",
    "Compare this period and the previous period in the revenue area chart, inspect sessions by device in the donut chart, and view new against returning visitors by channel.",
    "Search recent orders by customer, email, plan, id or status, and sort by customer, amount or date.",
    "Export revenue or orders as CSV from the Export menu, or orders directly from the table.",
    "Collapse or expand the navigation rail on medium and wide widths.",
  ],
  usage: `import { useState } from "react";
import {
  AnalyticsDashboardBlock,
  type DashboardData,
  type DashboardRange,
} from "@/components/expressive/blocks/analytics-dashboard";

export function Overview({ loadData }: { loadData: (range: DashboardRange) => DashboardData }) {
  const [range, setRange] = useState<DashboardRange>("30d");

  return (
    <AnalyticsDashboardBlock
      className="h-dvh"
      brandName="Northwind"
      user={{ name: "Mira Okafor", avatarSrc: "/avatars/mira.png" }}
      range={range}
      onRangeChange={setRange}
      getData={loadData}
      onCreateReport={() => console.log("New report")}
    />
  );
}`,
  guides: [
    {
      title: "Load data from an API",
      intro: [
        "`getData` is synchronous. Fetch the numbers for the active range in your parent component, then pass them back through a memoized `getData` function and control `range`.",
      ],
      code: `import { useCallback, useEffect, useState } from "react";
import {
  AnalyticsDashboardBlock,
  type DashboardData,
  type DashboardRange,
} from "@/components/expressive/blocks/analytics-dashboard";

export function LiveDashboard({ fallback }: { fallback: DashboardData }) {
  const [range, setRange] = useState<DashboardRange>("30d");
  const [data, setData] = useState<DashboardData>(fallback);

  useEffect(() => {
    let active = true;
    fetch(\`/api/analytics?range=\${range}\`)
      .then((res) => res.json())
      .then((next: DashboardData) => {
        if (active) setData(next);
      });
    return () => {
      active = false;
    };
  }, [range]);

  const getData = useCallback(() => data, [data]);

  return (
    <AnalyticsDashboardBlock
      range={range}
      onRangeChange={setRange}
      getData={getData}
    />
  );
}`,
      tips: [
        "Pass `lowerIsBetter: true` on metrics like bounce rate or latency so a negative delta uses the positive color.",
        "The first KPI card is styled with the primary container fill; the rest use a low surface container.",
      ],
    },
    {
      title: "Handle exports on your server",
      intro: [
        "Without `onExport`, the block builds a CSV string in the browser and triggers a download for `revenue-<range>.csv` or `orders-<range>.csv`. Pass `onExport` to generate the file on your backend instead.",
      ],
      code: `<AnalyticsDashboardBlock
  onExport={(dataset, range) => {
    window.location.assign(\`/api/export?dataset=\${dataset}&range=\${range}\`);
  }}
/>`,
    },
  ],
  props: {
    AnalyticsDashboardBlock: [
      { name: "brandName", type: "string", default: '"Expressive"', description: "Shown in the compact header and in navigation landmark labels." },
      { name: "brandMark", type: "ReactNode", description: "Replaces the default `cookie-9` shape mark next to the brand name." },
      { name: "title", type: "string", default: '"Overview"', description: "Main page heading and `<main>` accessible label." },
      { name: "user", type: "{ name: string; avatarSrc?: string }", default: '{ name: "Mira Okafor" }', description: "Avatar shown in the header." },
      { name: "navItems", type: "DashboardNavItem[]", default: "5 built-in items", description: "Navigation destinations for the rail and bottom bar." },
      { name: "defaultNavItem", type: "string", default: "first item id", description: "Initially active navigation item id." },
      { name: "onNavigate", type: "(id: string) => void", description: "Called when a navigation item is selected." },
      { name: "defaultRange", type: "DashboardRange", default: '"30d"', description: "Initial range when `range` is uncontrolled." },
      { name: "range", type: "DashboardRange", description: "Controlled active range." },
      { name: "onRangeChange", type: "(range: DashboardRange) => void", description: "Called when the user picks `7d`, `30d` or `90d`." },
      { name: "getData", type: "(range: DashboardRange) => DashboardData", default: "built-in sample data", description: "Returns the KPIs, charts and orders for a range." },
      { name: "onCreateReport", type: "() => void", description: "Called by the New report floating action button." },
      { name: "onExport", type: '(dataset: "revenue" | "orders", range: DashboardRange) => void', description: "Overrides the built-in browser CSV download." },
      { name: "notifications", type: "number", default: "3", description: "Unread count shown on the bell icon badge." },
      className,
    ],
    DashboardData: [
      { name: "kpis", type: "DashboardKpi[]", description: "KPI cards shown at the top of the page." },
      { name: "revenue", type: "{ label, revenue, previous }[]", description: "Points for the area chart comparing this period to the previous one." },
      { name: "devices", type: "DonutDatum[]", description: "Slices for the device donut chart. Built-in config expects `mobile`, `desktop` and `tablet` keys." },
      { name: "channels", type: "{ channel, new, returning }[]", description: "Stacked bar chart rows for new and returning visitors." },
      { name: "orders", type: "DashboardOrder[]", description: "Rows for the recent orders table." },
    ],
    DashboardKpi: [
      { name: "id / label", type: "string", description: "Unique key and visible card title. Built-in icons match `revenue`, `users`, `conversion` and `aov`." },
      { name: "value", type: "string", description: "Already formatted display value, such as `\"$128.4K\"`." },
      { name: "delta", type: "number", description: "Change from the previous period as a fraction (`0.124` shows `+12.4%`)." },
      { name: "lowerIsBetter", type: "boolean", description: "Flips the good/bad color and screen-reader wording for metrics where lower is better." },
      { name: "trend", type: "number[]", description: "Values plotted in the card sparkline." },
    ],
    DashboardOrder: [
      { name: "id / customer / email / plan", type: "string", description: "Order identifier, buyer info and plan name. All four are searchable." },
      { name: "status", type: '"paid" | "pending" | "refunded" | "failed"', description: "Rendered as a status pill and included in search." },
      { name: "amount", type: "number", description: "Dollar amount formatted with USD and no cents." },
      { name: "date", type: "string", description: "ISO date string (`YYYY-MM-DD`)." },
    ],
    DashboardNavItem: [
      { name: "id / label", type: "string", description: "Destination identifier and visible label." },
      { name: "icon", type: "ReactNode", description: "Icon shown in the rail and bottom navigation bar." },
      { name: "badge", type: "boolean | number", description: "Optional dot (`true`) or count on the icon." },
    ],
  },
  accessibility: [
    "Each KPI card is a labeled `<section>` region, and each delta includes screen-reader text stating whether the change is an improvement or a decline.",
    "The orders table has a screen-reader caption and sortable column headers with `aria-sort` state.",
    "The navigation rail toggle updates `aria-expanded`, and active destinations use `aria-current=\"page\"`.",
    "The bell icon button puts the unread count in its `aria-label`.",
  ],
  notes: [
    "Default data is deterministic and ends on December 12, 2026 so server and client renders match.",
    "The date subtitle below the title hardcodes the year `2026` even when you pass custom data.",
    "The compact bottom navigation bar shows only the first four `navItems`. Any later items appear only on medium and wide widths.",
    "The block defaults to `h-dvh` and measures its own width with `ResizeObserver`. Pass another height class if it sits inside a smaller panel.",
    "The notifications button has no click handler prop, so wire a popover or menu yourself if you want it to open.",
    "Active navigation state is internal only; pass `defaultNavItem` to set the starting item and handle route changes in `onNavigate`.",
  ],
};
