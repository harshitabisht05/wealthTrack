"use client";

import { useMemo } from "react";
import { CalendarDays, Plus } from "lucide-react";
import PortfolioSummaryCards from "../ui/PortfolioSummaryCards";
import ApiErrorState from "../ui/ApiErrorState";
import AssetAllocationChart from "../portfolio/AssetAllocationChart";
import PortfolioBreakdownTable from "../portfolio/PortfolioBreakdownTable";
import ProductSection from "../products/ProductSection";
import { deriveProductMetrics } from "../../lib/portfolio";

/**
 * OverviewTab — Dashboard page powered by GET /api/dashboard.
 * Displays 4 summary cards, Recharts Asset Allocation donut chart,
 * Dashboard Portfolio Overview table, and the Product Universe.
 */
export default function OverviewTab({
  dashboard,
  dashboardLoading = false,
  dashboardError = "",
  onRetryDashboard,
  products,
  productsLoading,
  productsError,
  onAdd,
  onNavigate,
  onRetryProducts,
  onSelectProduct,
}) {
  const summary = dashboard?.summary;
  const allocation = dashboard?.allocation || [];

  const activeRows = useMemo(
    () =>
      allocation
        .filter(
          (item) =>
            Number(item.invested_amount) > 0 || Number(item.current_value) > 0
        )
        .map((item) => {
          const { profitLoss, returnPct } = deriveProductMetrics(
            item.invested_amount,
            item.current_value
          );
          return {
            ...item,
            profit_loss: profitLoss,
            return_pct: returnPct,
          };
        }),
    [allocation]
  );

  const hasInvestments = activeRows.length > 0;

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.17em] text-teal">
            Overview
          </div>
          <h1 className="display mt-1 text-[27px] font-medium tracking-[-.03em] text-slateblue md:text-[32px]">
            Your financial canvas
          </h1>
          <p className="mt-1 text-[13px] text-slateblue/50">
            A considered view of what you&apos;re building.
          </p>
        </div>

        <div className="flex items-center gap-1.5 rounded-lg border border-slateblue/10 bg-white px-3 py-2 text-[9px] font-semibold text-slateblue/50">
          <CalendarDays size={13} className="text-teal" />
          As of{" "}
          {new Date().toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          })}
        </div>
      </div>

      {dashboardError && !dashboard ? (
        <ApiErrorState
          title="Could not load dashboard"
          message={dashboardError}
          onRetry={onRetryDashboard}
        />
      ) : (
        <>
          <PortfolioSummaryCards
            summary={summary}
            loading={dashboardLoading}
            currentDetail={
              hasInvestments
                ? `${activeRows.length} active product categor${
                    activeRows.length === 1 ? "y" : "ies"
                  }`
                : "No active holdings yet"
            }
          />

          {!dashboardLoading && !hasInvestments && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slateblue/[.08] bg-white p-6 shadow-soft">
              <div>
                <h2 className="display text-[18px] font-medium text-slateblue">
                  No investments yet. Start building your portfolio today.
                </h2>
                <p className="mt-1 text-[11px] text-slateblue/55">
                  Add your first holding to see asset allocation, returns, and
                  consolidated portfolio tracking.
                </p>
              </div>
              <button
                onClick={onAdd}
                className="inline-flex items-center gap-2 rounded-lg bg-deepteal px-4 py-2.5 text-[11px] font-semibold text-white transition hover:bg-deepteal/90"
              >
                <Plus size={14} />
                Add Your First Investment
              </button>
            </div>
          )}

          <div className="mt-5 grid gap-5 xl:grid-cols-[1fr_1.35fr]">
            <AssetAllocationChart
              allocation={allocation}
              totalInvested={summary?.total_invested ?? 0}
              loading={dashboardLoading}
            />

            <div className="rounded-2xl border border-slateblue/[.08] bg-white p-5 shadow-soft">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="display text-[16px] font-medium text-slateblue">
                    Portfolio Overview
                  </h3>
                  <p className="mt-0.5 text-[11px] text-slateblue/45">
                    Investment summary grouped by product
                  </p>
                </div>
                {onNavigate && (
                  <button
                    onClick={() => onNavigate("Portfolio")}
                    className="text-[11px] font-semibold text-teal hover:underline"
                  >
                    View full portfolio →
                  </button>
                )}
              </div>

              {dashboardLoading && !dashboard ? (
                <div className="mt-5 h-44 animate-pulse rounded-xl bg-paper" />
              ) : !hasInvestments ? (
                <div className="mt-6 rounded-xl border border-dashed border-slateblue/15 bg-paper/50 p-6 text-center text-[11px] text-slateblue/50">
                  Your product-wise portfolio summary will appear here once you
                  add an investment.
                </div>
              ) : (
                <div className="mt-4">
                  <PortfolioBreakdownTable
                    rows={activeRows}
                    summary={summary}
                    showHoldings={false}
                  />
                </div>
              )}
            </div>
          </div>
        </>
      )}

      <div className="mt-5">
        <ProductSection
          products={products}
          loading={productsLoading}
          error={productsError}
          onRetry={onRetryProducts}
          onSelectProduct={onSelectProduct}
        />
      </div>
    </>
  );
}
