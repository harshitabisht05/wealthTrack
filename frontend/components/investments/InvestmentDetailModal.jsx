"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  Calendar,
  Edit3,
  LoaderCircle,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";
import { api } from "../../lib/api";
import { money } from "../../lib/constants";
import Field from "../ui/Field";

const formatDate = (value) => {
  if (!value) return "—";
  return String(value).slice(0, 10);
};

/**
 * InvestmentDetailModal — Displays individual investment details, associated
 * transactions, inline edit form (PUT /investments/:id), and delete
 * confirmation (DELETE /investments/:id).
 */
export default function InvestmentDetailModal({
  investmentId,
  token,
  onClose,
  onUpdated,
  onDeleted,
  onRecordTransaction,
  refreshKey = 0,
}) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [investment, setInvestment] = useState(null);
  const [transactions, setTransactions] = useState([]);

  const [mode, setMode] = useState("view"); // "view" | "edit" | "confirm-delete"
  const [form, setForm] = useState({
    investment_name: "",
    invested_amount: "",
    current_value: "",
    investment_date: "",
    maturity_date: "",
    notes: "",
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [actionError, setActionError] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const fetchDetail = useCallback(async () => {
    if (!investmentId || !token) return;
    setLoading(true);
    setError("");
    try {
      const res = await api(`/investments/${investmentId}`, { token });
      const inv = res?.data?.investment || null;
      const txs = res?.data?.transactions || [];
      setInvestment(inv);
      setTransactions(txs);
      if (inv) {
        setForm({
          investment_name: inv.investment_name || "",
          invested_amount: String(inv.invested_amount ?? ""),
          current_value: String(inv.current_value ?? ""),
          investment_date: formatDate(inv.investment_date),
          maturity_date: formatDate(inv.maturity_date),
          notes: inv.notes || "",
        });
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [investmentId, token]);

  // refreshKey changes after a transaction is recorded elsewhere, so the
  // balances and transaction list shown here come fresh from the backend.
  useEffect(() => {
    fetchDetail();
  }, [fetchDetail, refreshKey]);

  const hasTransactions = transactions.length > 0;

  function validateForm() {
    const errs = {};
    const name = form.investment_name.trim();
    if (!name) {
      errs.investment_name = "Investment name is required.";
    } else if (name.length < 3 || name.length > 150) {
      errs.investment_name = "Name must be between 3 and 150 characters.";
    } else if (!/^[a-zA-Z0-9 ]+$/.test(name)) {
      errs.investment_name =
        "Name must contain only letters, numbers, and spaces.";
    }

    if (!hasTransactions) {
      const invested = Number(form.invested_amount);
      if (form.invested_amount === "" || Number.isNaN(invested) || invested < 0) {
        errs.invested_amount = "Invested amount must be 0 or greater.";
      }
    }

    const currentVal = Number(form.current_value);
    if (form.current_value === "" || Number.isNaN(currentVal) || currentVal < 0) {
      errs.current_value = "Current value must be 0 or greater.";
    }

    const today = new Date().toISOString().slice(0, 10);
    if (!form.investment_date) {
      errs.investment_date = "Investment date is required.";
    } else if (form.investment_date > today) {
      errs.investment_date = "Investment date cannot be in the future.";
    }

    if (!form.maturity_date) {
      errs.maturity_date = "Maturity date is required.";
    } else if (
      form.investment_date &&
      form.maturity_date <= form.investment_date
    ) {
      errs.maturity_date = "Maturity date must be after investment date.";
    }

    if (form.notes && form.notes.length > 500) {
      errs.notes = "Notes cannot exceed 500 characters.";
    }

    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function handleSave(e) {
    e.preventDefault();
    if (saving) return;
    setActionError("");
    if (!validateForm()) return;

    const payload = {
      investment_name: form.investment_name.trim(),
      current_value: Number(form.current_value),
      investment_date: form.investment_date,
      maturity_date: form.maturity_date,
      notes: form.notes.trim() || null,
    };

    if (!hasTransactions) {
      payload.invested_amount = Number(form.invested_amount);
    }

    setSaving(true);
    try {
      await api(`/investments/${investmentId}`, {
        method: "PUT",
        token,
        body: JSON.stringify(payload),
      });
      await fetchDetail();
      setMode("view");
      onUpdated?.("Investment updated successfully.");
    } catch (err) {
      setActionError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (deleting) return;
    setActionError("");
    setDeleting(true);
    try {
      await api(`/investments/${investmentId}`, {
        method: "DELETE",
        token,
      });
      onDeleted?.(investmentId, "Investment removed from active portfolio.");
    } catch (err) {
      setActionError(err.message);
      setDeleting(false);
    }
  }

  const profitLoss = Number(investment?.profit_loss || 0);
  const returnPct = Number(investment?.absolute_return_pct || 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slateblue/30 p-4 backdrop-blur-[2px] animate-fade-in"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slateblue/10 bg-white p-6 shadow-modal animate-modal-pop"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slateblue/[.08] pb-4">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[.16em] text-teal">
              {investment?.investment_product?.name || "Investment Details"}
            </div>
            <h2 className="display mt-1 text-[22px] font-medium text-slateblue">
              {loading
                ? "Loading investment..."
                : investment?.investment_name || "Investment"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slateblue/45 hover:bg-paper hover:text-slateblue"
          >
            <X size={18} />
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-14 text-[12px] text-slateblue/60">
            <LoaderCircle size={18} className="animate-spin text-teal" />
            Fetching investment details...
          </div>
        ) : error ? (
          <div className="py-8 text-center">
            <p className="text-[13px] font-semibold text-slateblue">
              Could not load investment
            </p>
            <p className="mt-1 text-[11px] text-rose">{error}</p>
            <button
              type="button"
              onClick={fetchDetail}
              className="mt-4 inline-flex items-center gap-2 rounded-lg border border-slateblue/15 px-4 py-2 text-[11px] font-semibold text-slateblue hover:bg-paper"
            >
              <RefreshCw size={13} />
              Retry
            </button>
          </div>
        ) : !investment ? (
          <div className="py-10 text-center text-[12px] text-slateblue/60">
            Investment not found.
          </div>
        ) : mode === "confirm-delete" ? (
          <div className="py-6">
            <div className="flex items-start gap-3 rounded-xl border border-rose/25 bg-rose/[.05] p-4">
              <AlertTriangle size={20} className="mt-0.5 shrink-0 text-rose" />
              <div>
                <h3 className="text-[13px] font-semibold text-slateblue">
                  Delete &ldquo;{investment.investment_name}&rdquo;?
                </h3>
                <p className="mt-1 text-[11px] leading-relaxed text-slateblue/70">
                  Deleting this investment removes it from your active portfolio,
                  investments list, and dashboard calculations. Historical
                  records are preserved safely in the database.
                </p>
              </div>
            </div>

            {actionError && (
              <p className="mt-3 text-[11px] font-medium text-rose">
                {actionError}
              </p>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => {
                  setActionError("");
                  setMode("view");
                }}
                className="rounded-lg border border-slateblue/15 px-4 py-2 text-[11px] font-semibold text-slateblue hover:bg-paper disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDelete}
                className="inline-flex items-center gap-2 rounded-lg bg-rose px-4 py-2 text-[11px] font-semibold text-white hover:bg-rose/90 disabled:opacity-60"
              >
                {deleting && <LoaderCircle size={13} className="animate-spin" />}
                {deleting ? "Deleting..." : "Confirm delete"}
              </button>
            </div>
          </div>
        ) : mode === "edit" ? (
          <form onSubmit={handleSave} className="mt-5 space-y-4">
            <div>
              <Field
                label="Investment Name"
                name="investment_name"
                type="text"
                value={form.investment_name}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, investment_name: e.target.value }))
                }
              />
              {fieldErrors.investment_name && (
                <p className="mt-1 text-[10px] text-rose">
                  {fieldErrors.investment_name}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Field
                  label="Invested Amount"
                  name="invested_amount"
                  type="number"
                  step="0.01"
                  min="0"
                  disabled={hasTransactions}
                  value={form.invested_amount}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, invested_amount: e.target.value }))
                  }
                />
                {hasTransactions ? (
                  <p className="mt-1 text-[10px] text-slateblue/55">
                    Locked because transactions already exist for this investment.
                  </p>
                ) : fieldErrors.invested_amount ? (
                  <p className="mt-1 text-[10px] text-rose">
                    {fieldErrors.invested_amount}
                  </p>
                ) : null}
              </div>

              <div>
                <Field
                  label="Current Value"
                  name="current_value"
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.current_value}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, current_value: e.target.value }))
                  }
                />
                {fieldErrors.current_value && (
                  <p className="mt-1 text-[10px] text-rose">
                    {fieldErrors.current_value}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Field
                  label="Investment Date"
                  name="investment_date"
                  type="date"
                  value={form.investment_date}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, investment_date: e.target.value }))
                  }
                />
                {fieldErrors.investment_date && (
                  <p className="mt-1 text-[10px] text-rose">
                    {fieldErrors.investment_date}
                  </p>
                )}
              </div>

              <div>
                <Field
                  label="Maturity Date"
                  name="maturity_date"
                  type="date"
                  value={form.maturity_date}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, maturity_date: e.target.value }))
                  }
                />
                {fieldErrors.maturity_date && (
                  <p className="mt-1 text-[10px] text-rose">
                    {fieldErrors.maturity_date}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="edit_notes"
                className="mb-1.5 block text-[9px] font-bold uppercase tracking-[.12em] text-slateblue/55"
              >
                Notes (optional)
              </label>
              <textarea
                id="edit_notes"
                rows={3}
                value={form.notes}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, notes: e.target.value }))
                }
                className="w-full rounded-lg border border-slateblue/10 bg-paper/60 px-3 py-2 text-[11px] outline-none transition placeholder:text-slateblue/30 focus:border-teal/50 focus:bg-white"
              />
              {fieldErrors.notes && (
                <p className="mt-1 text-[10px] text-rose">{fieldErrors.notes}</p>
              )}
            </div>

            {actionError && (
              <p className="text-[11px] font-medium text-rose">{actionError}</p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  setActionError("");
                  setFieldErrors({});
                  setMode("view");
                }}
                className="rounded-lg border border-slateblue/15 px-4 py-2 text-[11px] font-semibold text-slateblue hover:bg-paper disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg bg-deepteal px-4 py-2 text-[11px] font-semibold text-white hover:bg-deepteal/90 disabled:opacity-60"
              >
                {saving && <LoaderCircle size={13} className="animate-spin" />}
                {saving ? "Saving..." : "Save changes"}
              </button>
            </div>
          </form>
        ) : (
          <div className="mt-5 space-y-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-slateblue/[.08] bg-paper/40 p-3">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slateblue/45">
                  Invested
                </div>
                <div className="mt-1 text-[14px] font-semibold text-slateblue">
                  {money.format(Number(investment.invested_amount || 0))}
                </div>
              </div>
              <div className="rounded-xl border border-slateblue/[.08] bg-paper/40 p-3">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slateblue/45">
                  Current Value
                </div>
                <div className="mt-1 text-[14px] font-semibold text-slateblue">
                  {money.format(Number(investment.current_value || 0))}
                </div>
              </div>
              <div className="rounded-xl border border-slateblue/[.08] bg-paper/40 p-3">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slateblue/45">
                  Profit / Loss
                </div>
                <div
                  className={`mt-1 text-[14px] font-semibold ${
                    profitLoss >= 0 ? "text-teal" : "text-rose"
                  }`}
                >
                  {profitLoss >= 0 ? "+" : ""}
                  {money.format(profitLoss)}
                </div>
              </div>
              <div className="rounded-xl border border-slateblue/[.08] bg-paper/40 p-3">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slateblue/45">
                  Abs. Return
                </div>
                <div
                  className={`mt-1 text-[14px] font-semibold ${
                    returnPct >= 0 ? "text-teal" : "text-rose"
                  }`}
                >
                  {returnPct >= 0 ? "+" : ""}
                  {returnPct}%
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 rounded-xl border border-slateblue/[.08] p-4 sm:grid-cols-2">
              <div className="flex items-center gap-2 text-[11px] text-slateblue/75">
                <Calendar size={14} className="text-teal" />
                <span className="font-semibold text-slateblue">
                  Investment Date:
                </span>
                <span>{formatDate(investment.investment_date)}</span>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-slateblue/75">
                <Calendar size={14} className="text-teal" />
                <span className="font-semibold text-slateblue">
                  Maturity Date:
                </span>
                <span>{formatDate(investment.maturity_date)}</span>
              </div>
              {investment.notes && (
                <div className="sm:col-span-2 text-[11px] text-slateblue/75">
                  <span className="font-semibold text-slateblue">Notes: </span>
                  {investment.notes}
                </div>
              )}
            </div>

            <div>
              <h3 className="text-[12px] font-semibold text-slateblue">
                Transaction History ({transactions.length})
              </h3>
              {transactions.length === 0 ? (
                <p className="mt-2 rounded-xl border border-dashed border-slateblue/15 p-4 text-center text-[11px] text-slateblue/50">
                  No transactions recorded for this investment.
                </p>
              ) : (
                <div className="mt-2 overflow-x-auto rounded-xl border border-slateblue/[.08]">
                  <table className="w-full border-collapse text-left text-[11px]">
                    <thead>
                      <tr className="border-b border-slateblue/[.08] bg-paper/40 text-[10px] font-bold uppercase tracking-wider text-slateblue/45">
                        <th className="px-3 py-2">Date</th>
                        <th className="px-3 py-2">Type</th>
                        <th className="px-3 py-2">Amount</th>
                        <th className="px-3 py-2">Remarks</th>
                      </tr>
                    </thead>
                    <tbody>
                      {transactions.map((tx) => (
                        <tr
                          key={tx.id}
                          className="border-b border-slateblue/[.05] last:border-0"
                        >
                          <td className="px-3 py-2 text-slateblue/70">
                            {formatDate(tx.transaction_date)}
                          </td>
                          <td className="px-3 py-2 font-semibold text-slateblue">
                            {tx.transaction_type}
                          </td>
                          <td className="px-3 py-2 font-semibold text-slateblue">
                            {money.format(Number(tx.amount || 0))}
                          </td>
                          <td className="px-3 py-2 text-slateblue/65">
                            {tx.remarks || "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="flex flex-wrap justify-between gap-2 border-t border-slateblue/[.08] pt-4">
              <button
                type="button"
                onClick={() => {
                  setActionError("");
                  setMode("confirm-delete");
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose/25 px-3.5 py-2 text-[11px] font-semibold text-rose hover:bg-rose/[.06]"
              >
                <Trash2 size={13} />
                Delete
              </button>
              <div className="flex flex-wrap gap-2">
                {onRecordTransaction && (
                  <button
                    type="button"
                    onClick={() => onRecordTransaction(investment.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-teal/30 px-3.5 py-2 text-[11px] font-semibold text-teal hover:bg-teal/[.06]"
                  >
                    <ArrowLeftRight size={13} />
                    Record transaction
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setActionError("");
                    setFieldErrors({});
                    setMode("edit");
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-deepteal px-4 py-2 text-[11px] font-semibold text-white hover:bg-deepteal/90"
                >
                  <Edit3 size={13} />
                  Edit investment
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
