"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Plus,
  ReceiptText,
  RotateCcw,
} from "lucide-react";
import { fetchTransactions } from "../../lib/api";
import { formatDateIN, moneyExact, todayDateOnly } from "../../lib/constants";
import ApiErrorState from "../ui/ApiErrorState";

const PAGE_SIZE = 10;
const EMPTY_FILTERS = { type: "", from: "", to: "", investmentId: "" };

const selectClass =
  "h-9 w-full rounded-lg border border-slateblue/15 bg-paper px-3 text-[11px] font-semibold text-slateblue outline-none focus:border-teal";

function TypeBadge({ type }) {
  const isInvest = type === "INVEST";
  const Icon = isInvest ? ArrowUpRight : ArrowDownLeft;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-bold tracking-wider ${
        isInvest ? "bg-teal/10 text-teal" : "bg-rose/15 text-burgundy"
      }`}
    >
      <Icon size={11} />
      {type}
    </span>
  );
}

/**
 * TransactionsTab — Transaction History page powered by GET /api/transactions.
 * Filters (type, date range, investment) and pagination are applied by the
 * backend; `refreshKey` changes whenever balances change elsewhere in the app.
 */
export default function TransactionsTab({
  token,
  investments = [],
  refreshKey = 0,
  onAdd,
  onSelectInvestment,
}) {
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const requestId = useRef(0);

  const rangeInvalid = Boolean(filters.from && filters.to && filters.from > filters.to);
  const hasFilters = Object.values(filters).some(Boolean);

  const load = useCallback(async () => {
    if (!token || rangeInvalid) return;
    const id = ++requestId.current; // ignore responses from superseded requests
    setLoading(true);
    setError("");
    try {
      const res = await fetchTransactions(token, { ...filters, page, limit: PAGE_SIZE });
      if (id !== requestId.current) return;
      const data = res?.data || {};
      const pg = data.pagination || null;
      // If the current page no longer exists (e.g. after a filter change), go back to the last page.
      if (pg && pg.totalPages > 0 && page > pg.totalPages) {
        setPage(pg.totalPages);
        return;
      }
      setRows(data.transactions || []);
      setPagination(pg);
    } catch (e) {
      if (id !== requestId.current) return;
      setError(e.message);
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [token, filters, page, rangeInvalid]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const updateFilter = (name, value) => {
    setFilters((prev) => ({ ...prev, [name]: value }));
    setPage(1);
  };

  const resetFilters = () => {
    setFilters(EMPTY_FILTERS);
    setPage(1);
  };

  const totalRecords = pagination?.totalRecords ?? 0;
  const totalPages = pagination?.totalPages ?? 0;
  const firstLoad = loading && !pagination;

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-[.17em] text-teal">
            Money in &amp; out
          </div>
          <h1 className="display mt-1 text-[28px] font-medium text-slateblue">
            Transaction History
          </h1>
          <p className="mt-1 text-[11px] text-slateblue/50">
            Every investment and withdrawal recorded against your holdings.
          </p>
        </div>

        <button
          onClick={onAdd}
          className="flex items-center gap-2 rounded-lg bg-deepteal px-3 py-2.5 text-[10px] font-semibold text-white transition hover:bg-deepteal/90"
        >
          <Plus size={14} />
          Add transaction
        </button>
      </div>

      {error && !pagination ? (
        <ApiErrorState
          title="Could not load your transactions"
          message={error}
          onRetry={load}
        />
      ) : firstLoad ? (
        <div className="h-64 animate-pulse rounded-2xl border border-slateblue/[.08] bg-white p-5 shadow-soft" />
      ) : totalRecords === 0 && !hasFilters ? (
        <div className="grid-paper rounded-2xl border border-slateblue/10 bg-white px-6 py-12 text-center">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-teal/10 text-teal">
            <ReceiptText size={22} />
          </div>
          <h2 className="display mt-4 text-[20px] font-medium text-slateblue">
            No transactions yet
          </h2>
          <p className="mx-auto mt-1 max-w-[380px] text-[11px] leading-5 text-slateblue/55">
            Top up an investment or record a withdrawal, and it will appear here.
          </p>
          <button
            onClick={onAdd}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-deepteal px-4 py-2.5 text-[11px] font-semibold text-white transition hover:bg-deepteal/90"
          >
            <Plus size={14} />
            Add Transaction
          </button>
        </div>
      ) : (
        <div className="rounded-2xl border border-slateblue/[.08] bg-white p-5 shadow-soft">
          {/* Filters */}
          <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1.4fr_auto] lg:items-end">
            <label className="block">
              <span className="mb-1 block text-[9px] font-bold uppercase tracking-[.12em] text-slateblue/50">
                Type
              </span>
              <select
                value={filters.type}
                onChange={(e) => updateFilter("type", e.target.value)}
                className={selectClass}
              >
                <option value="">All</option>
                <option value="INVEST">INVEST</option>
                <option value="WITHDRAW">WITHDRAW</option>
              </select>
            </label>

            <label className="block">
              <span className="mb-1 block text-[9px] font-bold uppercase tracking-[.12em] text-slateblue/50">
                Date from
              </span>
              <input
                type="date"
                value={filters.from}
                max={filters.to || todayDateOnly()}
                onChange={(e) => updateFilter("from", e.target.value)}
                className={selectClass}
              />
            </label>

            <label className="block">
              <span className="mb-1 block text-[9px] font-bold uppercase tracking-[.12em] text-slateblue/50">
                Date to
              </span>
              <input
                type="date"
                value={filters.to}
                min={filters.from || undefined}
                onChange={(e) => updateFilter("to", e.target.value)}
                className={selectClass}
              />
            </label>

            <label className="block">
              <span className="mb-1 block text-[9px] font-bold uppercase tracking-[.12em] text-slateblue/50">
                Investment
              </span>
              <select
                value={filters.investmentId}
                onChange={(e) => updateFilter("investmentId", e.target.value)}
                className={selectClass}
              >
                <option value="">All investments</option>
                {investments.map((inv) => (
                  <option key={inv.id} value={String(inv.id)}>
                    {inv.investment_name}
                    {inv.investment_product?.name ? ` — ${inv.investment_product.name}` : ""}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={resetFilters}
              disabled={!hasFilters}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slateblue/15 px-3 text-[10px] font-semibold text-slateblue hover:bg-paper disabled:opacity-40"
            >
              <RotateCcw size={12} />
              Reset filters
            </button>
          </div>

          {rangeInvalid && (
            <p className="mb-3 rounded-lg bg-rose/10 px-3 py-2 text-[10px] text-burgundy">
              &ldquo;Date from&rdquo; cannot be later than &ldquo;Date to&rdquo;.
            </p>
          )}

          {error && (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-rose/10 px-3 py-2 text-[10px] text-burgundy">
              <span>{error}</span>
              <button onClick={load} className="font-semibold underline">
                Retry
              </button>
            </div>
          )}

          {rows.length === 0 && !loading ? (
            <div className="rounded-xl border border-dashed border-slateblue/15 bg-paper/50 p-8 text-center text-[11px] text-slateblue/55">
              No transactions match the selected filters.
            </div>
          ) : (
            <div
              className={`overflow-x-auto transition-opacity ${loading ? "opacity-50" : ""}`}
              aria-busy={loading}
            >
              <table className="w-full min-w-[760px] text-left text-[11px]">
                <thead>
                  <tr className="border-b border-slateblue/[.08] text-[9px] font-bold uppercase tracking-[.12em] text-slateblue/45">
                    <th className="pb-2.5 pr-3">Txn ID</th>
                    <th className="pb-2.5 pr-3">Investment</th>
                    <th className="pb-2.5 pr-3">Product</th>
                    <th className="pb-2.5 pr-3">Type</th>
                    <th className="pb-2.5 pr-3 text-right">Amount</th>
                    <th className="pb-2.5 pr-3">Date</th>
                    <th className="pb-2.5">Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slateblue/[.06]">
                  {rows.map((tx) => {
                    const inv = tx.investment;
                    const deleted = Boolean(inv?.deletedAt);
                    const clickable = Boolean(onSelectInvestment && inv && !deleted);
                    const isInvest = tx.transaction_type === "INVEST";
                    return (
                      <tr
                        key={tx.id}
                        onClick={clickable ? () => onSelectInvestment(inv.id) : undefined}
                        title={clickable ? "View investment details" : undefined}
                        className={clickable ? "cursor-pointer transition hover:bg-paper/60" : ""}
                      >
                        <td className="py-3 pr-3 font-mono text-[10px] text-slateblue/50">
                          #{tx.id}
                        </td>
                        <td className="py-3 pr-3 font-semibold text-slateblue">
                          {inv?.investment_name || "—"}
                          {deleted && (
                            <span className="ml-1.5 rounded bg-slateblue/10 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider text-slateblue/50">
                              Deleted
                            </span>
                          )}
                        </td>
                        <td className="py-3 pr-3 text-slateblue/70">
                          {inv?.investment_product?.name || "—"}
                          {inv?.investment_product?.code && (
                            <span className="ml-1 text-[9px] text-slateblue/40">
                              ({inv.investment_product.code})
                            </span>
                          )}
                        </td>
                        <td className="py-3 pr-3">
                          <TypeBadge type={tx.transaction_type} />
                        </td>
                        <td
                          className={`whitespace-nowrap py-3 pr-3 text-right font-semibold ${
                            isInvest ? "text-teal" : "text-rose"
                          }`}
                        >
                          {isInvest ? "+" : "−"}
                          {moneyExact.format(Number(tx.amount || 0))}
                        </td>
                        <td className="whitespace-nowrap py-3 pr-3 text-slateblue/60">
                          {formatDateIN(tx.transaction_date)}
                        </td>
                        <td className="max-w-[220px] truncate py-3 text-slateblue/60" title={tx.remarks || undefined}>
                          {tx.remarks || "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {totalRecords > 0 && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slateblue/[.08] pt-4">
              <div className="text-[10px] text-slateblue/55">
                Page <span className="font-semibold text-slateblue">{pagination.currentPage}</span> of{" "}
                <span className="font-semibold text-slateblue">{totalPages}</span>
                <span className="px-1.5">·</span>
                {totalRecords} record{totalRecords === 1 ? "" : "s"}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={loading || page <= 1}
                  className="inline-flex items-center gap-1 rounded-lg border border-slateblue/15 px-3 py-1.5 text-[10px] font-semibold text-slateblue hover:bg-paper disabled:opacity-40"
                >
                  <ChevronLeft size={13} />
                  Previous
                </button>
                <button
                  type="button"
                  onClick={() => setPage((p) => p + 1)}
                  disabled={loading || page >= totalPages}
                  className="inline-flex items-center gap-1 rounded-lg border border-slateblue/15 px-3 py-1.5 text-[10px] font-semibold text-slateblue hover:bg-paper disabled:opacity-40"
                >
                  Next
                  <ChevronRight size={13} />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}
