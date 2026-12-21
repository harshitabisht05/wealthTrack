"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CalendarRange, Filter, Plus, RotateCcw } from "lucide-react";
import { fetchProductReport } from "../../lib/api";
import { formatDateIN } from "../../lib/constants";
import ApiErrorState from "../ui/ApiErrorState";
import PortfolioSummaryCards from "../ui/PortfolioSummaryCards";
import PortfolioBreakdownTable from "../portfolio/PortfolioBreakdownTable";
import ProductComparisonChart from "../reports/ProductComparisonChart";

const EMPTY_RANGE = { from: "", to: "" };
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function validateRange({ from, to }) {
  if (from && !DATE_PATTERN.test(from)) return "Enter a valid From date.";
  if (to && !DATE_PATTERN.test(to)) return "Enter a valid To date.";
  if (from && to && from > to) return "From date cannot be later than To date.";
  return "";
}

const inputClass =
  "h-9 w-full rounded-lg border border-slateblue/15 bg-paper px-3 text-[11px] font-semibold text-slateblue outline-none focus:border-teal";

/**
 * ReportsTab — Product-wise performance report powered by GET /api/reports/products.
 * Summary cards, comparison chart and breakdown table (with Grand Total) all render
 * the backend response directly; the date range is applied server-side on investment_date.
 * `refreshKey` changes whenever investments or transactions change elsewhere in the app.
 */
export default function ReportsTab({ token, refreshKey = 0, onAdd }) {
  const [draft, setDraft] = useState(EMPTY_RANGE);
  const [applied, setApplied] = useState(EMPTY_RANGE);
  const [rangeError, setRangeError] = useState("");
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const requestId = useRef(0);

  const load = useCallback(async () => {
    if (!token) return;
    const id = ++requestId.current; // ignore responses from superseded requests
    setLoading(true);
    setError("");
    try {
      const res = await fetchProductReport(token, applied);
      if (id !== requestId.current) return;
      setReport(res?.data || null);
    } catch (e) {
      if (id !== requestId.current) return;
      setError(e.message);
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [token, applied]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  function applyFilter(e) {
    e.preventDefault();
    const msg = validateRange(draft);
    setRangeError(msg);
    if (msg) return;
    setApplied({ ...draft });
  }

  function resetFilter() {
    setDraft(EMPTY_RANGE);
    setRangeError("");
    setApplied(EMPTY_RANGE);
  }

  const summary = report?.summary;
  const products = report?.products || [];
  const hasFilter = Boolean(applied.from || applied.to);
  const draftChanged = draft.from !== applied.from || draft.to !== applied.to;
  const isEmpty = Boolean(report) && Number(summary?.total_holdings || 0) === 0;
  const productCount = products.length;

  const scopeLabel = hasFilter
    ? `Investments dated ${applied.from ? `from ${formatDateIN(applied.from)}` : ""}${
        applied.from && applied.to ? " " : ""
      }${applied.to ? `to ${formatDateIN(applied.to)}` : ""}`
    : "All active investments";

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-[.17em] text-teal">
            Performance report
          </div>
          <h1 className="display mt-1 text-[28px] font-medium text-slateblue">
            Reports
          </h1>
          <p className="mt-1 text-[11px] text-slateblue/50">
            Product-wise performance of your investments.
          </p>
        </div>

        <button
          onClick={onAdd}
          className="flex items-center gap-2 rounded-lg bg-deepteal px-3 py-2.5 text-[10px] font-semibold text-white transition hover:bg-deepteal/90"
        >
          <Plus size={14} />
          Add investment
        </button>
      </div>

      {/* Date range filter (applies to investment_date) */}
      <form
        onSubmit={applyFilter}
        noValidate
        className="mb-5 rounded-2xl border border-slateblue/[.08] bg-white p-4 shadow-soft"
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto_auto] lg:items-end">
          <label className="block">
            <span className="mb-1 block text-[9px] font-bold uppercase tracking-[.12em] text-slateblue/50">
              From date
            </span>
            <input
              type="date"
              value={draft.from}
              max={draft.to || undefined}
              onChange={(e) => setDraft((d) => ({ ...d, from: e.target.value }))}
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[9px] font-bold uppercase tracking-[.12em] text-slateblue/50">
              To date
            </span>
            <input
              type="date"
              value={draft.to}
              min={draft.from || undefined}
              onChange={(e) => setDraft((d) => ({ ...d, to: e.target.value }))}
              className={inputClass}
            />
          </label>
          <button
            type="submit"
            disabled={loading || !draftChanged}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-deepteal px-4 text-[10px] font-semibold text-white hover:bg-deepteal/90 disabled:opacity-40"
          >
            <Filter size={12} />
            Apply filter
          </button>
          <button
            type="button"
            onClick={resetFilter}
            disabled={loading || (!hasFilter && !draft.from && !draft.to)}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slateblue/15 px-3 text-[10px] font-semibold text-slateblue hover:bg-paper disabled:opacity-40"
          >
            <RotateCcw size={12} />
            Reset filter
          </button>
        </div>
        {rangeError && (
          <p role="alert" className="mt-3 rounded-lg bg-rose/10 px-3 py-2 text-[10px] text-burgundy">
            {rangeError}
          </p>
        )}
        <p className="mt-3 flex items-center gap-1.5 text-[10px] text-slateblue/50">
          <CalendarRange size={12} className="text-teal" />
          {scopeLabel} · filtered by investment date
        </p>
      </form>

      {error && !report ? (
        <ApiErrorState title="Could not load the report" message={error} onRetry={load} />
      ) : (
        <>
          {error && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-rose/10 px-3 py-2 text-[10px] text-burgundy">
              <span>{error}</span>
              <button onClick={load} className="font-semibold underline">
                Retry
              </button>
            </div>
          )}

          <div className={`transition-opacity ${loading && report ? "opacity-60" : ""}`} aria-busy={loading}>
            <PortfolioSummaryCards
              summary={summary}
              loading={loading}
              showHoldings
              returnLabel="Overall Return (%)"
              investedDetail={hasFilter ? "Principal in the selected period" : "Cumulative principal invested"}
              currentDetail={
                productCount > 0
                  ? `Across ${productCount} product categor${productCount === 1 ? "y" : "ies"}`
                  : "No holdings in scope"
              }
              holdingsDetail={hasFilter ? "Investments in the selected period" : "Active investments"}
            />

            {isEmpty ? (
              <div className="mt-5 rounded-2xl border border-slateblue/[.08] bg-white p-8 text-center shadow-soft">
                <h2 className="display text-[18px] font-medium text-slateblue">
                  {hasFilter
                    ? "No investments in this date range."
                    : "No investments yet. Your report will appear here."}
                </h2>
                <p className="mt-1 text-[11px] text-slateblue/55">
                  {hasFilter
                    ? "Try a wider range, or reset the filter to see your full report."
                    : "Add an investment to see product-wise performance, returns and comparisons."}
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  {hasFilter && (
                    <button
                      onClick={resetFilter}
                      className="inline-flex items-center gap-2 rounded-lg border border-slateblue/15 px-4 py-2.5 text-[11px] font-semibold text-slateblue hover:bg-paper"
                    >
                      <RotateCcw size={13} />
                      Reset filter
                    </button>
                  )}
                  <button
                    onClick={onAdd}
                    className="inline-flex items-center gap-2 rounded-lg bg-deepteal px-4 py-2.5 text-[11px] font-semibold text-white transition hover:bg-deepteal/90"
                  >
                    <Plus size={14} />
                    Add Investment
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="mt-5">
                  <ProductComparisonChart products={products} loading={loading} />
                </div>

                <div className="mt-5 rounded-2xl border border-slateblue/[.08] bg-white p-5 shadow-soft">
                  <div className="mb-4">
                    <h2 className="display text-[16px] font-medium text-slateblue">
                      Product-wise Report
                    </h2>
                    <p className="mt-0.5 text-[11px] text-slateblue/45">
                      Holdings, invested amount, current value and returns by product
                    </p>
                  </div>
                  {loading && !report ? (
                    <div className="h-52 animate-pulse rounded-xl bg-paper" />
                  ) : (
                    <PortfolioBreakdownTable rows={products} summary={summary} showHoldings />
                  )}
                </div>
              </>
            )}
          </div>
        </>
      )}
    </>
  );
}
