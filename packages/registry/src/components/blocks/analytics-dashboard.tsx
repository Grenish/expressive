"use client";

import * as React from "react";
import { Avatar } from "@/registry/components/avatar";
import { Badge, BadgeAnchor } from "@/registry/components/badge";
import { Button } from "@/registry/components/button";
import { ConnectedButton, ConnectedButtonGroup } from "@/registry/components/button-group";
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
  Sparkline,
  type ChartConfig,
  type DonutDatum,
} from "@/registry/components/chart";
import { Fab } from "@/registry/components/fab";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/registry/components/menu";
import { NavigationBar, NavigationBarItem } from "@/registry/components/navigation-bar";
import { NavigationRail, NavigationRailItem } from "@/registry/components/navigation-rail";
import { Shape } from "@/registry/components/shape";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow, type SortDirection } from "@/registry/components/table";
import { TextField } from "@/registry/components/text-field";
import type { MaterialShapeName } from "@/registry/tokens/material-shapes";
import { cn } from "@/registry/lib/utils";

/*
 * Analytics dashboard block: an adaptive app shell around a live overview.
 *
 * The shell follows the Material 3 window size classes, measured on the block
 * itself (container queries), so it adapts inside any layout, not only to the
 * viewport: a bottom navigation bar on compact widths, a navigation rail on
 * medium ones, and an expanded rail with an extended FAB on wide ones.
 *
 * It is an app shell: the block fills its height (the viewport by default; pass
 * an `h-*` class to size it) and the page scrolls inside the rounded surface.
 *
 * The page: KPI cards with sparklines and period-over-period deltas, a revenue
 * area chart against the previous period, sessions by device and by channel,
 * and a searchable, sortable orders table. Everything follows the 7 / 30 / 90
 * day range. Pass `getData` to plug in your own numbers; without it the block
 * renders deterministic sample data, so server and client agree.
 */

export type DashboardRange = "7d" | "30d" | "90d";

export interface DashboardKpi {
  id: string;
  label: string;
  /** Already formatted, e.g. "$128.4K". */
  value: string;
  /** Change against the previous period, as a fraction (0.124 = +12.4%). */
  delta: number;
  /** Set when a lower number is the good direction (bounce rate, latency…). */
  lowerIsBetter?: boolean;
  /** The metric over the period, for the sparkline. */
  trend: number[];
}

export type DashboardOrderStatus = "paid" | "pending" | "refunded" | "failed";

export interface DashboardOrder {
  id: string;
  customer: string;
  email: string;
  plan: string;
  status: DashboardOrderStatus;
  /** In dollars. */
  amount: number;
  /** ISO date. */
  date: string;
}

export interface DashboardData {
  kpis: DashboardKpi[];
  /** One point per day (or week, for long ranges): this period against the previous one. */
  revenue: Array<{ label: string; revenue: number; previous: number }>;
  devices: DonutDatum[];
  channels: Array<{ channel: string; new: number; returning: number }>;
  orders: DashboardOrder[];
}

export interface DashboardNavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  /** A dot (`true`) or a count on the icon. */
  badge?: boolean | number;
}

export interface AnalyticsDashboardBlockProps {
  brandName?: string;
  /** Replaces the default Material shape mark next to the brand name. */
  brandMark?: React.ReactNode;
  title?: string;
  user?: { name: string; avatarSrc?: string };
  /** Navigation destinations. The first is active by default. */
  navItems?: DashboardNavItem[];
  defaultNavItem?: string;
  onNavigate?: (id: string) => void;
  defaultRange?: DashboardRange;
  range?: DashboardRange;
  onRangeChange?: (range: DashboardRange) => void;
  /** Numbers for a range. Defaults to built-in sample data. */
  getData?: (range: DashboardRange) => DashboardData;
  /** Called by the FAB. */
  onCreateReport?: () => void;
  /** Called by the export menu. Without it, the block downloads a CSV. */
  onExport?: (dataset: "revenue" | "orders", range: DashboardRange) => void;
  /** Unread notifications, shown as a badge. */
  notifications?: number;
  className?: string;
}

// ---------------------------------------------------------------------------
// Icons (24px, stroked; swap for your icon set)

function Svg({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {children}
    </svg>
  );
}

const icons = {
  menu: <path d="M4 6h16M4 12h16M4 18h16" />,
  menuOpen: <path d="M4 6h11M4 12h8M4 18h11M20 9l-3 3 3 3" />,
  overview: (
    <>
      <rect x="3" y="3" width="7.5" height="9" rx="2" />
      <rect x="13.5" y="3" width="7.5" height="5" rx="2" />
      <rect x="13.5" y="11" width="7.5" height="10" rx="2" />
      <rect x="3" y="15" width="7.5" height="6" rx="2" />
    </>
  ),
  reports: <path d="M4 4v16h16M8 16v-4M12.5 16V8M17 16v-6" />,
  customers: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14.5a6.5 6.5 0 0 1 3 5.5" />
    </>
  ),
  products: <path d="M21 7.5 12 3 3 7.5v9l9 4.5 9-4.5v-9ZM3 7.5l9 4.5 9-4.5M12 12v9" />,
  settings: (
    <>
      <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
      <circle cx="15" cy="7" r="2.25" />
      <circle cx="9" cy="17" r="2.25" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  download: <path d="M12 4v11m0 0 4.5-4.5M12 15l-4.5-4.5M5 20h14" />,
  bell: <path d="M6 16v-5a6 6 0 1 1 12 0v5l1.5 2h-15L6 16ZM10 21a2.2 2.2 0 0 0 4 0" />,
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m20 20-4.2-4.2" />
    </>
  ),
  up: <path d="M7 17 17 7M9 7h8v8" />,
  down: <path d="M7 7l10 10M17 9v8H9" />,
  revenue: <path d="M12 3v18M16.5 7.5c-.8-1.3-2.4-2-4.5-2-2.6 0-4.5 1.3-4.5 3.2 0 4.6 9 2.4 9 6.8 0 1.9-1.9 3.3-4.5 3.3-2.2 0-4-.8-4.8-2.3" />,
  users: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 21a7.5 7.5 0 0 1 15 0" />
    </>
  ),
  conversion: <path d="M4 5h16l-6 7.5V19l-4 2v-8.5L4 5Z" />,
  basket: <path d="M3 8h18l-1.8 10.2a2 2 0 0 1-2 1.8H6.8a2 2 0 0 1-2-1.8L3 8ZM8 8l4-5 4 5M9 12.5v3.5M15 12.5v3.5" />,
} satisfies Record<string, React.ReactNode>;

type IconName = keyof typeof icons;

function Icon({ name, className }: { name: IconName; className?: string }) {
  return <Svg className={className}>{icons[name]}</Svg>;
}

const defaultNav: DashboardNavItem[] = [
  { id: "overview", label: "Overview", icon: <Icon name="overview" /> },
  { id: "reports", label: "Reports", icon: <Icon name="reports" /> },
  { id: "customers", label: "Customers", icon: <Icon name="customers" />, badge: 3 },
  { id: "products", label: "Products", icon: <Icon name="products" /> },
  { id: "settings", label: "Settings", icon: <Icon name="settings" /> },
];

// ---------------------------------------------------------------------------
// Sample data: deterministic, so the server render and the client agree.

const DAY = 86_400_000;
/** The last day of the sample data. */
const END = Date.UTC(2026, 11, 12);

const shortDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const fullDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const compactUsd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", notation: "compact", maximumFractionDigits: 1 });
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const usdCents = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const whole = new Intl.NumberFormat("en-US");
const percent = new Intl.NumberFormat("en-US", { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 });
const share = new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 0 });
const signedPercent = new Intl.NumberFormat("en-US", { style: "percent", signDisplay: "exceptZero", minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** A stable pseudo-random number in [0, 1) for a day. */
function noise(day: number, salt: number) {
  let t = (Math.imul(day + 10_007, 2_654_435_761) ^ Math.imul(salt, 40_503)) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
}

/** One day of traffic; `day` counts back from END (0 is END, -1 the day before). */
function dayStats(day: number) {
  const weekday = new Date(END + day * DAY).getUTCDay();
  const weekend = weekday === 0 || weekday === 6 ? 0.78 : 1;
  const growth = 1 + 0.0032 * (day + 200);
  const sessions = 5200 * growth * weekend * (0.9 + 0.2 * noise(day, 1));
  const users = sessions * (0.68 + 0.06 * noise(day, 2));
  const orders = sessions * (0.031 + 0.008 * noise(day, 3));
  const revenue = orders * (78 + 16 * noise(day, 4));
  return { sessions, users, orders, revenue };
}

const rangeDays: Record<DashboardRange, number> = { "7d": 7, "30d": 30, "90d": 91 };

function sum(values: number[]) {
  return values.reduce((total, value) => total + value, 0);
}

function sampleData(range: DashboardRange): DashboardData {
  const days = rangeDays[range];
  // Long ranges plot weekly totals; short ones, every day.
  const bucket = range === "90d" ? 7 : 1;
  const buckets = days / bucket;

  const current = Array.from({ length: days }, (_, i) => dayStats(i - days + 1));
  const previous = Array.from({ length: days }, (_, i) => dayStats(i - 2 * days + 1));
  const grouped = (list: ReturnType<typeof dayStats>[], key: keyof ReturnType<typeof dayStats>) =>
    Array.from({ length: buckets }, (_, b) => sum(list.slice(b * bucket, (b + 1) * bucket).map((d) => d[key])));

  const revenue = grouped(current, "revenue");
  const previousRevenue = grouped(previous, "revenue");
  const totals = (list: ReturnType<typeof dayStats>[]) => ({
    revenue: sum(list.map((d) => d.revenue)),
    users: sum(list.map((d) => d.users)),
    orders: sum(list.map((d) => d.orders)),
    sessions: sum(list.map((d) => d.sessions)),
  });
  const now = totals(current);
  const before = totals(previous);
  const change = (a: number, b: number) => (a - b) / b;
  const conversion = now.orders / now.sessions;
  const aov = now.revenue / now.orders;

  const sessions = Math.round(now.sessions);
  const channelShares = [
    ["Organic", 0.36, 0.64],
    ["Direct", 0.24, 0.38],
    ["Referral", 0.15, 0.71],
    ["Social", 0.14, 0.82],
    ["Email", 0.11, 0.22],
  ] as const;

  return {
    kpis: [
      { id: "revenue", label: "Revenue", value: compactUsd.format(now.revenue), delta: change(now.revenue, before.revenue), trend: revenue },
      { id: "users", label: "Active users", value: compact.format(now.users), delta: change(now.users, before.users), trend: grouped(current, "users") },
      {
        id: "conversion",
        label: "Conversion rate",
        value: percent.format(conversion),
        delta: change(conversion, before.orders / before.sessions),
        trend: Array.from({ length: buckets }, (_, b) => {
          const slice = current.slice(b * bucket, (b + 1) * bucket);
          return sum(slice.map((d) => d.orders)) / sum(slice.map((d) => d.sessions));
        }),
      },
      {
        id: "aov",
        label: "Avg. order value",
        value: usdCents.format(aov),
        delta: change(aov, before.revenue / before.orders),
        trend: Array.from({ length: buckets }, (_, b) => {
          const slice = current.slice(b * bucket, (b + 1) * bucket);
          return sum(slice.map((d) => d.revenue)) / sum(slice.map((d) => d.orders));
        }),
      },
    ],
    revenue: revenue.map((value, b) => ({
      label: shortDate.format(END + (b * bucket - days + bucket) * DAY),
      revenue: Math.round(value),
      previous: Math.round(previousRevenue[b] ?? 0),
    })),
    devices: [
      { key: "mobile", name: "Mobile", value: Math.round(sessions * 0.57) },
      { key: "desktop", name: "Desktop", value: Math.round(sessions * 0.36) },
      { key: "tablet", name: "Tablet", value: Math.round(sessions * 0.07) },
    ],
    channels: channelShares.map(([channel, share, fresh]) => ({
      channel,
      new: Math.round(sessions * share * fresh),
      returning: Math.round(sessions * share * (1 - fresh)),
    })),
    orders: sampleOrders,
  };
}

const sampleOrders: DashboardOrder[] = [
  { id: "#4821", customer: "Mira Okafor", email: "mira@northwind.example", plan: "Team", status: "paid", amount: 1188, date: "2026-12-12" },
  { id: "#4820", customer: "Jonas Weber", email: "jonas@lumen.example", plan: "Pro", status: "pending", amount: 348, date: "2026-12-12" },
  { id: "#4819", customer: "Priya Raman", email: "priya@orbit.example", plan: "Enterprise", status: "paid", amount: 4800, date: "2026-12-11" },
  { id: "#4818", customer: "Leo Martins", email: "leo@fieldnotes.example", plan: "Starter", status: "failed", amount: 96, date: "2026-12-11" },
  { id: "#4817", customer: "Hana Sato", email: "hana@kumo.example", plan: "Pro", status: "paid", amount: 348, date: "2026-12-10" },
  { id: "#4816", customer: "Owen Brooks", email: "owen@tidewater.example", plan: "Team", status: "refunded", amount: 1188, date: "2026-12-09" },
  { id: "#4815", customer: "Sana Iqbal", email: "sana@parallel.example", plan: "Pro", status: "paid", amount: 348, date: "2026-12-09" },
  { id: "#4814", customer: "Tomás Rivera", email: "tomas@solstice.example", plan: "Enterprise", status: "paid", amount: 6200, date: "2026-12-08" },
];

const revenueConfig: ChartConfig = {
  revenue: { label: "This period", color: "primary", shape: "circle" },
  previous: { label: "Previous period", color: "on-surface-variant", shape: "diamond", dashed: true },
};

const deviceConfig: ChartConfig = {
  mobile: { label: "Mobile", color: "primary", shape: "cookie-9" },
  desktop: { label: "Desktop", color: "var(--ex-color-tertiary-fixed-dim)", shape: "clover-4" },
  tablet: { label: "Tablet", color: "var(--ex-color-primary-fixed-dim)", shape: "diamond" },
};

const channelConfig: ChartConfig = {
  new: { label: "New", color: "primary", shape: "circle" },
  returning: { label: "Returning", color: "var(--ex-color-tertiary-fixed-dim)", shape: "flower" },
};

const kpiLook: Record<string, { icon: IconName; shape: MaterialShapeName }> = {
  revenue: { icon: "revenue", shape: "cookie-9" },
  users: { icon: "users", shape: "clover-4" },
  conversion: { icon: "conversion", shape: "soft-burst" },
  aov: { icon: "basket", shape: "flower" },
};

const statusLook: Record<DashboardOrderStatus, { label: string; className: string }> = {
  paid: { label: "Paid", className: "bg-primary-container text-on-primary-container" },
  pending: { label: "Pending", className: "bg-tertiary-container text-on-tertiary-container" },
  refunded: { label: "Refunded", className: "bg-surface-container-highest text-on-surface-variant" },
  failed: { label: "Failed", className: "bg-error-container text-on-error-container" },
};

const rangeLabel: Record<DashboardRange, string> = { "7d": "7 days", "30d": "30 days", "90d": "90 days" };

// ---------------------------------------------------------------------------
// Pieces

/** The block's own width: the shell adapts to its container, not the window. */
function useWidth(ref: React.RefObject<HTMLElement | null>) {
  const [width, setWidth] = React.useState<number | null>(null);
  React.useEffect(() => {
    const element = ref.current;
    if (!element) return;
    setWidth(element.getBoundingClientRect().width);
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => entry && setWidth(entry.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}

function BrandMark() {
  return (
    <span className="relative grid size-9 shrink-0 place-items-center">
      <Shape name="cookie-9" className="absolute inset-0 size-full text-primary" />
      <span className="relative font-brand text-label-large font-bold text-on-primary">E</span>
    </span>
  );
}

function Delta({ kpi, onContainer }: { kpi: DashboardKpi; onContainer?: boolean }) {
  const up = kpi.delta >= 0;
  const good = kpi.lowerIsBetter ? !up : up;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 rounded-shape-full px-2 py-0.5 text-label-medium tabular-nums",
        onContainer ? "bg-on-primary-container/10 text-on-primary-container" : good ? "bg-primary/10 text-primary" : "bg-error/10 text-error",
      )}
    >
      <Icon name={up ? "up" : "down"} className="size-3.5" />
      {signedPercent.format(kpi.delta)}
      <span className="sr-only">{good ? ", an improvement" : ", a decline"} on the previous period</span>
    </span>
  );
}

function KpiCard({ kpi, featured, range }: { kpi: DashboardKpi; featured: boolean; range: DashboardRange }) {
  const look = kpiLook[kpi.id] ?? { icon: "reports" as const, shape: "cookie-9" as const };
  return (
    <section
      aria-label={kpi.label}
      className={cn(
        "flex min-w-0 flex-col gap-4 rounded-shape-extra-large p-5",
        featured ? "bg-primary-container text-on-primary-container" : "bg-surface-container-low text-on-surface",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h3 className={cn("text-title-small", featured ? "text-on-primary-container" : "text-on-surface-variant")}>{kpi.label}</h3>
          <p className="font-brand text-headline-medium font-semibold tracking-tight tabular-nums">{kpi.value}</p>
        </div>
        <span aria-hidden="true" className="relative grid size-11 shrink-0 place-items-center">
          <Shape name={look.shape} className={cn("absolute inset-0 size-full", featured ? "text-primary" : "text-tertiary-fixed-dim")} />
          <Icon name={look.icon} className={cn("relative size-5", featured ? "text-on-primary" : "text-on-tertiary-fixed")} />
        </span>
      </div>
      <div className="flex items-end justify-between gap-3">
        <div className="flex flex-col items-start gap-1">
          <Delta kpi={kpi} onContainer={featured} />
          <span className={cn("text-body-small", featured ? "text-on-primary-container/80" : "text-on-surface-variant")}>vs. previous {rangeLabel[range]}</span>
        </div>
        <Sparkline
          data={kpi.trend}
          color={featured ? "var(--ex-color-on-primary-container)" : "primary"}
          height={40}
          className="w-28 shrink-0"
          aria-label={`${kpi.label} trend`}
        />
      </div>
    </section>
  );
}

function StatusPill({ status }: { status: DashboardOrderStatus }) {
  const look = statusLook[status];
  return <span className={cn("inline-flex items-center rounded-shape-full px-2.5 py-0.5 text-label-medium whitespace-nowrap", look.className)}>{look.label}</span>;
}

type SortKey = "customer" | "amount" | "date";

function OrdersTable({ orders, onExport }: { orders: DashboardOrder[]; onExport: () => void }) {
  const [query, setQuery] = React.useState("");
  const [sort, setSort] = React.useState<{ key: SortKey; direction: Exclude<SortDirection, "none"> }>({ key: "date", direction: "descending" });

  const rows = React.useMemo(() => {
    const needle = query.trim().toLowerCase();
    const filtered = needle
      ? orders.filter((order) => [order.customer, order.email, order.plan, order.id, statusLook[order.status].label].some((field) => field.toLowerCase().includes(needle)))
      : orders;
    const factor = sort.direction === "ascending" ? 1 : -1;
    return [...filtered].sort((a, b) => {
      const order = sort.key === "amount" ? a.amount - b.amount : sort.key === "date" ? a.date.localeCompare(b.date) : a.customer.localeCompare(b.customer);
      return (order || a.id.localeCompare(b.id)) * factor;
    });
  }, [orders, query, sort]);

  const sortFor = (key: SortKey): SortDirection => (sort.key === key ? sort.direction : "none");
  const toggle = (key: SortKey) =>
    setSort((current) => ({
      key,
      // A new column starts from its natural order: names A–Z, newest and biggest first.
      direction: current.key === key ? (current.direction === "ascending" ? "descending" : "ascending") : key === "customer" ? "ascending" : "descending",
    }));

  const headingId = React.useId();

  return (
    <section aria-labelledby={headingId} className="flex min-w-0 flex-col gap-4 rounded-shape-extra-large bg-surface-container-low p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h3 id={headingId} className="text-title-large text-on-surface">
            Recent orders
          </h3>
          <p className="text-body-medium text-on-surface-variant">
            {rows.length === orders.length ? `${orders.length} orders` : `${rows.length} of ${orders.length} orders`}
          </p>
        </div>
        <div className="flex w-full items-center gap-2 @xl/main:w-auto">
          <TextField
            label="Search orders"
            variant="pill"
            size="sm"
            value={query}
            onValueChange={(value) => setQuery(String(value))}
            leadingIcon={<Icon name="search" />}
            clearable
            onClear={() => setQuery("")}
            className="min-w-0 flex-1 @xl/main:w-60"
          />
          <Button size="icon-sm" variant="tonal" aria-label="Download orders as CSV" onClick={onExport}>
            <Icon name="download" />
          </Button>
        </div>
      </div>
      <Table variant="plain" density="compact" className="min-w-[32rem]">
        <TableCaption className="sr-only">Recent orders, sortable by customer, amount and date</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead sort={sortFor("customer")} onSort={() => toggle("customer")}>
              Customer
            </TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="hidden @3xl/main:table-cell">Plan</TableHead>
            <TableHead numeric sort={sortFor("amount")} onSort={() => toggle("amount")}>
              Amount
            </TableHead>
            <TableHead numeric sort={sortFor("date")} onSort={() => toggle("date")}>
              Date
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((order) => (
            <TableRow key={order.id}>
              <TableCell>
                <div className="flex min-w-0 items-center gap-3 py-1.5">
                  <Avatar alt={order.customer} size="sm" color={order.status === "failed" ? "surface" : "primary"} />
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate text-label-large text-on-surface">{order.customer}</span>
                    <span className="truncate text-body-small text-on-surface-variant">{order.email}</span>
                  </div>
                </div>
              </TableCell>
              <TableCell>
                <StatusPill status={order.status} />
              </TableCell>
              <TableCell className="hidden text-on-surface-variant @3xl/main:table-cell">{order.plan}</TableCell>
              <TableCell numeric className="tabular-nums">
                {usd.format(order.amount)}
              </TableCell>
              <TableCell numeric className="text-on-surface-variant tabular-nums whitespace-nowrap">
                {fullDate.format(Date.parse(`${order.date}T00:00:00Z`))}
              </TableCell>
            </TableRow>
          ))}
          {rows.length === 0 && (
            <TableRow>
              <TableCell colSpan={5} className="py-8 text-center text-on-surface-variant">
                No orders match “{query.trim()}”.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </section>
  );
}

function downloadCsv(filename: string, rows: Array<Array<string | number>>) {
  const csv = rows.map((row) => row.map((cell) => (/[",\n]/.test(String(cell)) ? `"${String(cell).replaceAll('"', '""')}"` : String(cell))).join(",")).join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

// ---------------------------------------------------------------------------
// Block

export function AnalyticsDashboardBlock({
  brandName = "Expressive",
  brandMark,
  title = "Overview",
  user = { name: "Mira Okafor" },
  navItems = defaultNav,
  defaultNavItem,
  onNavigate,
  defaultRange = "30d",
  range: rangeProp,
  onRangeChange,
  getData = sampleData,
  onCreateReport,
  onExport,
  notifications = 3,
  className,
}: AnalyticsDashboardBlockProps) {
  const root = React.useRef<HTMLDivElement>(null);
  const width = useWidth(root);
  const [innerRange, setInnerRange] = React.useState<DashboardRange>(defaultRange);
  const range = rangeProp ?? innerRange;
  const [active, setActive] = React.useState(defaultNavItem ?? navItems[0]?.id);
  // The rail expands on its own on wide blocks; the menu button overrides that until the block resizes past a breakpoint.
  const [railChoice, setRailChoice] = React.useState<boolean | null>(null);
  const wide = (width ?? 1280) >= 1100;
  const railExpanded = railChoice ?? wide;

  React.useEffect(() => setRailChoice(null), [wide]);

  const data = React.useMemo(() => getData(range), [getData, range]);
  const totalSessions = sum(data.devices.map((d) => d.value));
  const first = data.revenue[0]?.label;
  const last = data.revenue.at(-1)?.label;

  const pickRange = (next: DashboardRange) => {
    if (rangeProp === undefined) setInnerRange(next);
    onRangeChange?.(next);
  };
  const navigate = (id: string) => {
    setActive(id);
    onNavigate?.(id);
  };
  const exportData = (dataset: "revenue" | "orders") => {
    if (onExport) return onExport(dataset, range);
    if (dataset === "revenue") downloadCsv(`revenue-${range}.csv`, [["period", "revenue", "previous"], ...data.revenue.map((p) => [p.label, p.revenue, p.previous])]);
    else downloadCsv(`orders-${range}.csv`, [["id", "customer", "email", "plan", "status", "amount", "date"], ...data.orders.map((o) => [o.id, o.customer, o.email, o.plan, o.status, o.amount, o.date])]);
  };

  const mark = brandMark ?? <BrandMark />;

  return (
    <div
      ref={root}
      data-slot="analytics-dashboard"
      className={cn(
        "@container flex h-dvh w-full overflow-hidden bg-surface-container text-on-surface",
        // Until measured, don't animate the rail into its first width.
        width === null && "[&_[data-slot=navigation-rail]]:transition-none",
        className,
      )}
    >
      {/* Medium and wider: the navigation rail. */}
      <div className="hidden h-full shrink-0 overflow-y-auto @2xl:block">
        <NavigationRail
          aria-label={`${brandName} navigation`}
          expanded={railExpanded}
          header={
            <>
              <Button
                size="icon"
                variant="standard"
                aria-label={railExpanded ? "Collapse navigation" : "Expand navigation"}
                aria-expanded={railExpanded}
                onClick={() => setRailChoice(!railExpanded)}
              >
                <Icon name={railExpanded ? "menuOpen" : "menu"} />
              </Button>
              {/* One FAB that grows its label with the rail, instead of swapping to an extended FAB. */}
              <Fab color="tertiary-container" icon={<Icon name="plus" />} aria-label="New report" onClick={onCreateReport} className="w-max px-4">
                <span
                  aria-hidden="true"
                  className={cn("grid transition-[grid-template-columns] spring-spatial-default", railExpanded ? "grid-cols-[1fr]" : "grid-cols-[0fr]")}
                >
                  {/* The padding is inside the clip, so a collapsed label takes no width and the FAB stays square. */}
                  <span className="overflow-hidden text-title-medium whitespace-nowrap">
                    <span className="ps-3">New report</span>
                  </span>
                </span>
              </Fab>
            </>
          }
        >
          {navItems.map((item) => (
            <NavigationRailItem
              key={item.id}
              render={<button type="button" />}
              icon={item.icon}
              label={item.label}
              badge={item.badge}
              active={item.id === active}
              onClick={() => navigate(item.id)}
            />
          ))}
        </NavigationRail>
      </div>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {/* Compact: a top app bar… */}
        <header className="flex shrink-0 items-center gap-3 px-4 py-3 @2xl:hidden">
          {mark}
          <span className="min-w-0 flex-1 truncate font-brand text-title-large font-semibold">{brandName}</span>
          <Button size="icon" variant="standard" aria-label={`Notifications, ${notifications} unread`}>
            <BadgeAnchor badge={notifications ? <Badge count={notifications} /> : null}>
              <Icon name="bell" />
            </BadgeAnchor>
          </Button>
          <Avatar alt={user.name} src={user.avatarSrc} size="sm" />
        </header>

        <main
          aria-label={title}
          className="@container/main flex min-h-0 min-w-0 flex-1 flex-col gap-4 overflow-y-auto rounded-t-shape-extra-large *:shrink-0 bg-surface px-3 pt-5 pb-6 @2xl:my-3 @2xl:me-3 @2xl:rounded-shape-extra-large @xl/main:gap-5 @xl/main:px-6 @xl/main:pt-6"
        >
          {/* Page header */}
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4 px-1">
            <div className="flex min-w-0 flex-col gap-1">
              <p className="text-label-large text-primary">Analytics</p>
              <h2 className="font-brand text-headline-medium font-bold tracking-tight text-on-surface @3xl/main:text-headline-large">{title}</h2>
              <p className="text-body-medium text-on-surface-variant">
                {first} – {last}, 2026 · compared with the previous {rangeLabel[range]}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ConnectedButtonGroup
                aria-label="Date range"
                size="sm"
                value={[range]}
                onValueChange={(next) => {
                  const picked = next[0] as DashboardRange | undefined;
                  if (picked) pickRange(picked);
                }}
              >
                <ConnectedButton value="7d">7D</ConnectedButton>
                <ConnectedButton value="30d">30D</ConnectedButton>
                <ConnectedButton value="90d">90D</ConnectedButton>
              </ConnectedButtonGroup>
              <Menu>
                <MenuTrigger render={<Button size="sm" variant="tonal" icon={<Icon name="download" />} />}>Export</MenuTrigger>
                <MenuContent align="end">
                  <MenuItem onClick={() => exportData("revenue")}>Revenue as CSV</MenuItem>
                  <MenuItem onClick={() => exportData("orders")}>Orders as CSV</MenuItem>
                </MenuContent>
              </Menu>
              <div className="ms-1 hidden items-center gap-2 @2xl/main:flex">
                <Button size="icon" variant="standard" aria-label={`Notifications, ${notifications} unread`}>
                  <BadgeAnchor badge={notifications ? <Badge count={notifications} /> : null}>
                    <Icon name="bell" />
                  </BadgeAnchor>
                </Button>
                <Avatar alt={user.name} src={user.avatarSrc} size="md" />
              </div>
            </div>
          </div>

          {/* KPIs */}
          <div className="grid gap-3 @xl/main:grid-cols-2 @5xl/main:grid-cols-4">
            {data.kpis.map((kpi, i) => (
              <KpiCard key={kpi.id} kpi={kpi} featured={i === 0} range={range} />
            ))}
          </div>

          {/* Revenue and devices */}
          <div className="grid gap-3 @5xl/main:grid-cols-3">
            <Chart config={revenueConfig} variant="filled" valueFormatter={(value) => usd.format(value)} className="min-w-0 rounded-shape-extra-large @5xl/main:col-span-2">
              <ChartHeader>
                <div className="flex flex-col gap-0.5">
                  <ChartTitle>Revenue</ChartTitle>
                  <ChartDescription>
                    {range === "90d" ? "Weekly" : "Daily"} revenue against the previous {rangeLabel[range]}
                  </ChartDescription>
                </div>
                <ChartActions>
                  <ChartLegend marker="line" />
                </ChartActions>
              </ChartHeader>
              <AreaChart
                data={data.revenue}
                index="label"
                height={260}
                yAxisFormatter={(value) => compactUsd.format(value)}
                aria-label={`Revenue for the last ${rangeLabel[range]}`}
              />
            </Chart>

            <Chart config={deviceConfig} variant="filled" valueFormatter={(value) => whole.format(value)} className="min-w-0 rounded-shape-extra-large">
              <ChartHeader>
                <div className="flex flex-col gap-0.5">
                  <ChartTitle>Sessions by device</ChartTitle>
                  <ChartDescription>Share of {compact.format(totalSessions)} sessions</ChartDescription>
                </div>
              </ChartHeader>
              <div className="flex flex-1 flex-col items-center justify-center gap-4">
                <DonutChart
                  data={data.devices}
                  size={196}
                  thickness={26}
                  centerValue={compact.format(totalSessions)}
                  centerLabel="Sessions"
                  aria-label="Sessions by device"
                />
                <ChartLegend marker="shape" align="center" />
              </div>
            </Chart>
          </div>

          {/* Channels and orders */}
          <div className="grid gap-3 @5xl/main:grid-cols-3">
            <Chart config={channelConfig} variant="filled" valueFormatter={(value) => whole.format(value)} className="min-w-0 rounded-shape-extra-large">
              <ChartHeader>
                <div className="flex flex-col gap-0.5">
                  <ChartTitle>Channels</ChartTitle>
                  <ChartDescription>New and returning visitors</ChartDescription>
                </div>
                <ChartActions>
                  <ChartLegend marker="shape" />
                </ChartActions>
              </ChartHeader>
              <BarChart
                data={data.channels}
                index="channel"
                layout="horizontal"
                stacked
                height={288}
                radius={10}
                yAxisFormatter={(value) => compact.format(value)}
                aria-label="Visitors by channel"
              />
              <dl className="mt-auto grid grid-cols-2 gap-2">
                {(["new", "returning"] as const).map((key) => {
                  const total = sum(data.channels.map((c) => c[key]));
                  const all = sum(data.channels.map((c) => c.new + c.returning));
                  return (
                    <div key={key} className="flex flex-col gap-0.5 rounded-shape-large bg-surface-container px-4 py-3">
                      <dt className="text-label-medium text-on-surface-variant">{key === "new" ? "New visitors" : "Returning"}</dt>
                      <dd className="font-brand text-title-large font-semibold tabular-nums">{share.format(all ? total / all : 0)}</dd>
                      <dd className="text-body-small text-on-surface-variant">{compact.format(total)} sessions</dd>
                    </div>
                  );
                })}
              </dl>
            </Chart>
            <div className="min-w-0 @5xl/main:col-span-2">
              <OrdersTable orders={data.orders} onExport={() => exportData("orders")} />
            </div>
          </div>
        </main>

        {/* …and a navigation bar. */}
        <NavigationBar aria-label={`${brandName} navigation`} className="shrink-0 @2xl:hidden">
          {navItems.slice(0, 4).map((item) => (
            <NavigationBarItem
              key={item.id}
              render={<button type="button" />}
              icon={item.icon}
              label={item.label}
              badge={item.badge}
              active={item.id === active}
              onClick={() => navigate(item.id)}
            />
          ))}
        </NavigationBar>
      </div>
    </div>
  );
}
