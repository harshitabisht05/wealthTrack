"use client";

import { BarChart3 } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { money } from "../../lib/constants";
import { formatReturnPct, formatSignedMoney } from "../../lib/portfolio";

// Two categorical slots from the app palette (ALLOCATION_COLORS), validated
// together for lightness, chroma, colour-blind separation and 3:1 contrast on white.
const SERIES = [
  { key: "invested_amount", label: "Total invested", color: "#0284C7" },
  { key: "current_value", label: "Current value", color: "#D97706" },
];

const compactInr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  notation: "compact",
  maximumFractionDigits: 1,
});

function ComparisonTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const item = payload[0]?.payload;
  if (!item) return null;
  const pl = Number(item.profit_loss || 0);
  const plColor = pl > 0 ? "text-emerald-600" : pl < 0 ? "text-red-600" : "text-slateblue";

  return (
    <div className="min-w-[190px] rounded-xl border border-slateblue/15 bg-white px-3 py-2.5 text-[11px] shadow-lg">
      <div className="flex items-center gap-2 font-semibold text-slateblue">
        <span>{item.name}</span>
        {item.code && (
          <span className="rounded bg-paper px-1.5 py-0.5 text-[9px] font-bold text-slateblue/65">
            {item.code}
          </span>
        )}
      </div>
      {SERIES.map((s) => (
        <div key={s.key} className="mt-1 flex items-center justify-between gap-4 tabular-nums text-slateblue/75">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-sm" style={{ backgroundColor: s.color }} />
            {s.label}
          </span>
          <span className="font-semibold text-slateblue">{money.format(item[s.key])}</span>
        </div>
      ))}
      <div className="mt-1.5 flex items-center justify-between gap-4 border-t border-slateblue/10 pt-1.5 tabular-nums">
        <span className="text-slateblue/75">Profit / Loss</span>
        <span className={`font-semibold ${plColor}`}>
          {formatSignedMoney(pl)} ({formatReturnPct(item.return_pct)})
        </span>
      </div>
      <div className="mt-0.5 text-[10px] text-slateblue/50">
        {item.holdings_count} holding{item.holdings_count === 1 ? "" : "s"}
      </div>
    </div>
  );
}

/**
 * ProductComparisonChart — Recharts grouped bars comparing total invested vs
 * current value per product, from GET /api/reports/products.
 */
export default function ProductComparisonChart({ products = [], loading = false }) {
  const data = products
    .filter((p) => Number(p.invested_amount) > 0 || Number(p.current_value) > 0)
    .map((p) => ({
      ...p,
      label: p.code || p.name,
      invested_amount: Number(p.invested_amount || 0),
      current_value: Number(p.current_value || 0),
    }));

  return (
    <div className="rounded-2xl border border-slateblue/[.08] bg-white p-5 shadow-soft">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="display text-[16px] font-medium text-slateblue">
            Invested vs Current Value
          </h3>
          <p className="mt-0.5 text-[11px] text-slateblue/45">
            Product-wise comparison for the selected period
          </p>
        </div>
        {/* Legend: colour swatch carries identity; the text stays in text ink. */}
        <div className="flex flex-wrap items-center gap-4 text-[11px] font-medium text-slateblue/75">
          {SERIES.map((s) => (
            <span key={s.key} className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: s.color }} />
              {s.label}
            </span>
          ))}
        </div>
      </div>

      {loading && data.length === 0 ? (
        <div className="mt-5 h-64 animate-pulse rounded-xl bg-paper" />
      ) : data.length === 0 ? (
        <div className="mt-6 grid h-40 place-items-center rounded-xl border border-dashed border-slateblue/15 bg-paper/50 p-6 text-center text-[11px] text-slateblue/50">
          <div>
            <BarChart3 size={20} className="mx-auto mb-2 text-slateblue/30" />
            No product data to chart for this period.
          </div>
        </div>
      ) : (
        <div className="mt-4 h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 4 }} barGap={2} barCategoryGap="28%">
              <CartesianGrid vertical={false} stroke="#E8ECEB" />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={{ stroke: "#E8ECEB" }}
                tick={{ fontSize: 10, fill: "#2F4454", fillOpacity: 0.7 }}
                interval={0}
              />
              <YAxis
                tickFormatter={(v) => compactInr.format(v)}
                tickLine={false}
                axisLine={false}
                width={64}
                tick={{ fontSize: 10, fill: "#2F4454", fillOpacity: 0.55 }}
              />
              <Tooltip content={<ComparisonTooltip />} cursor={{ fill: "rgba(47,68,84,.05)" }} />
              {SERIES.map((s) => (
                <Bar
                  key={s.key}
                  dataKey={s.key}
                  name={s.label}
                  fill={s.color}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={36}
                  isAnimationActive={false}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
