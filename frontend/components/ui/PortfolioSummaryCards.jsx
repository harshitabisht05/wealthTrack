import {
  ArrowDownLeft,
  ArrowDownRight,
  ArrowUpRight,
  Layers,
  Percent,
  WalletCards,
} from "lucide-react";
import MetricCard from "./MetricCard";
import { money } from "../../lib/constants";
import { formatReturnPct, formatSignedMoney } from "../../lib/portfolio";

/**
 * PortfolioSummaryCards — Shared KPI strip consumed by Dashboard (GET /api/dashboard),
 * Portfolio (GET /api/portfolio) and Reports (GET /api/reports/products).
 * Passing `showHoldings` adds a fifth "Total Holdings" card (summary.total_holdings).
 */
export default function PortfolioSummaryCards({
  summary,
  loading = false,
  investedDetail = "Cumulative principal invested",
  currentDetail = "Latest valuation across holdings",
  returnLabel = "Absolute Return (%)",
  showHoldings = false,
  holdingsDetail = "Active investments in scope",
}) {
  const gridClass = showHoldings
    ? "grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5"
    : "grid gap-3 sm:grid-cols-2 xl:grid-cols-4";

  if (loading && !summary) {
    return (
      <div className={gridClass}>
        {(showHoldings ? [0, 1, 2, 3, 4] : [0, 1, 2, 3]).map((idx) => (
          <div
            key={idx}
            className="h-[136px] animate-pulse rounded-2xl border border-[#E8ECEB] bg-white p-5 shadow-soft"
          />
        ))}
      </div>
    );
  }

  const totalInvested = Number(summary?.total_invested ?? 0);
  const currentValue = Number(summary?.current_value ?? 0);
  const totalProfit = Number(summary?.total_profit ?? 0);
  const absoluteReturnPct = Number(summary?.absolute_return_pct ?? 0);

  const profitTone =
    totalProfit > 0 ? "emerald" : totalProfit < 0 ? "red" : "slate";
  const profitTextColor =
    totalProfit > 0
      ? "text-emerald-600"
      : totalProfit < 0
        ? "text-red-600"
        : "text-slateblue";

  const returnTone =
    absoluteReturnPct > 0 ? "emerald" : absoluteReturnPct < 0 ? "red" : "slate";
  const returnTextColor =
    absoluteReturnPct > 0
      ? "text-emerald-600"
      : absoluteReturnPct < 0
        ? "text-red-600"
        : "text-slateblue";

  return (
    <div className={gridClass}>
      <MetricCard
        label="Total Invested"
        value={money.format(totalInvested)}
        detail={investedDetail}
        icon={ArrowDownLeft}
        tone="slate"
      />
      <MetricCard
        label="Current Portfolio Value"
        value={money.format(currentValue)}
        detail={currentDetail}
        icon={WalletCards}
        tone="teal"
      />
      <MetricCard
        label="Total Profit / Loss"
        value={formatSignedMoney(totalProfit)}
        detail={
          totalProfit > 0
            ? "Net unrealized gain"
            : totalProfit < 0
              ? "Net unrealized loss"
              : "At break-even"
        }
        icon={totalProfit < 0 ? ArrowDownRight : ArrowUpRight}
        tone={profitTone}
        valueClassName={profitTextColor}
      />
      <MetricCard
        label={returnLabel}
        value={formatReturnPct(absoluteReturnPct)}
        detail="Overall return on invested capital"
        icon={Percent}
        tone={returnTone}
        valueClassName={returnTextColor}
      />
      {showHoldings && (
        <MetricCard
          label="Total Holdings"
          value={Number(summary?.total_holdings ?? 0).toLocaleString("en-IN")}
          detail={holdingsDetail}
          icon={Layers}
          tone="slate"
        />
      )}
    </div>
  );
}
