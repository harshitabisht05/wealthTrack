"use client";

import { useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Info,
  LoaderCircle,
  X,
} from "lucide-react";
import { createTransaction } from "../../lib/api";
import {
  formatDateIN,
  moneyExact,
  todayDateOnly,
  TRANSACTION_RULES,
} from "../../lib/constants";
import Field from "../ui/Field";

const AMOUNT_PATTERN = /^\d+(\.\d{1,2})?$/;

// "1234.5" -> 123450 (integer paise). Avoids floating-point comparisons.
function toPaise(value) {
  const [whole = "0", frac = ""] = String(value ?? "0").trim().split(".");
  return Number(whole || "0") * 100 + Number((frac + "00").slice(0, 2));
}

const TYPE_OPTIONS = [
  {
    value: "INVEST",
    label: "Invest",
    hint: "Add money",
    icon: ArrowUpRight,
    active: "border-teal bg-teal/10 text-teal",
  },
  {
    value: "WITHDRAW",
    label: "Withdraw",
    hint: "Take money out",
    icon: ArrowDownLeft,
    active: "border-rose bg-rose/10 text-burgundy",
  },
];

/**
 * TransactionModal — Dialog form for recording an INVEST or WITHDRAW via
 * `POST /transactions`. Investment options come from the already-loaded
 * GET /investments list. Balances shown after saving come from the API response.
 */
export default function TransactionModal({
  investments = [],
  investmentsLoading = false,
  token,
  initialInvestmentId = null,
  onClose,
  onRecorded,
  notify,
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [form, setForm] = useState({
    investment_id: initialInvestmentId ? String(initialInvestmentId) : "",
    type: "",
    amount: "",
    transaction_date: todayDateOnly(),
    remarks: "",
  });

  const selected = useMemo(
    () => investments.find((inv) => String(inv.id) === form.investment_id) || null,
    [investments, form.investment_id]
  );

  const update = (name, value) => {
    setForm((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  function validate() {
    const errs = {};
    const today = todayDateOnly();
    const amount = form.amount.trim();

    if (!form.investment_id || !selected) {
      errs.investment_id = "Select an investment.";
    }
    if (!form.type) {
      errs.type = "Choose Invest or Withdraw.";
    }

    if (!amount) {
      errs.amount = "Enter an amount.";
    } else if (!AMOUNT_PATTERN.test(amount)) {
      errs.amount = "Enter a valid amount with at most 2 decimal places.";
    } else if (toPaise(amount) < TRANSACTION_RULES.minAmount * 100) {
      errs.amount = `Amount must be greater than zero (minimum ₹${TRANSACTION_RULES.minAmount}).`;
    } else if (
      form.type === "WITHDRAW" &&
      selected &&
      toPaise(amount) > toPaise(selected.current_value)
    ) {
      errs.amount = `You can withdraw at most ${moneyExact.format(
        Number(selected.current_value || 0)
      )}.`;
    }

    if (!form.transaction_date || !/^\d{4}-\d{2}-\d{2}$/.test(form.transaction_date)) {
      errs.transaction_date = "Enter a valid date.";
    } else if (form.transaction_date > today) {
      errs.transaction_date = "Date cannot be in the future.";
    } else if (
      selected?.investment_date &&
      form.transaction_date < String(selected.investment_date).slice(0, 10)
    ) {
      errs.transaction_date = `Date cannot be before the investment date (${formatDateIN(
        selected.investment_date
      )}).`;
    }

    if (form.remarks.length > TRANSACTION_RULES.remarksMaxLength) {
      errs.remarks = `Remarks cannot exceed ${TRANSACTION_RULES.remarksMaxLength} characters.`;
    }

    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function submit(e) {
    e.preventDefault();
    if (busy) return; // guard against double submission
    setError("");
    if (!validate()) return;

    setBusy(true);
    try {
      const res = await createTransaction(token, {
        investment_id: Number(form.investment_id),
        type: form.type,
        amount: Number(form.amount),
        transaction_date: form.transaction_date,
        ...(form.remarks.trim() ? { remarks: form.remarks.trim() } : {}),
      });
      const tx = res?.data?.transaction;
      const inv = res?.data?.investment;
      const verb = tx?.transaction_type === "WITHDRAW" ? "Withdrawal" : "Investment";
      notify?.(
        inv
          ? `${verb} of ${moneyExact.format(Number(tx?.amount || 0))} recorded. ${
              inv.investment_name
            } is now ${moneyExact.format(Number(inv.current_value || 0))}.`
          : "Transaction recorded successfully."
      );
      onRecorded?.(res?.data);
      onClose();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  const noInvestments = !investmentsLoading && investments.length === 0;

  return (
    <div
      className="fixed inset-0 z-[55] flex items-center justify-center bg-deepteal/55 p-4 backdrop-blur-sm"
      onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="tx-title"
        className="thin-scroll max-h-[90vh] w-full max-w-[520px] overflow-y-auto rounded-2xl border border-white/30 bg-white p-6 shadow-2xl animate-modal-pop md:p-8"
      >
        <div className="flex items-start justify-between">
          <div>
            <div className="text-[9px] font-bold uppercase tracking-[.16em] text-teal">
              Transaction entry
            </div>
            <h2
              id="tx-title"
              className="display mt-1 text-[25px] font-medium text-slateblue"
            >
              Record a transaction
            </h2>
            <p className="mt-1 text-[10px] text-slateblue/50">
              Add money to, or withdraw from, an existing investment.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="grid h-8 w-8 place-items-center rounded-full bg-paper text-slateblue/50 hover:text-slateblue disabled:opacity-50"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={submit} noValidate className="mt-6 grid gap-4">
          {/* Investment */}
          <div>
            <label
              htmlFor="tx_investment"
              className="mb-1.5 block text-[9px] font-bold uppercase tracking-[.12em] text-slateblue/55"
            >
              Investment
            </label>
            <select
              id="tx_investment"
              value={form.investment_id}
              disabled={investmentsLoading || noInvestments}
              onChange={(e) => update("investment_id", e.target.value)}
              className="h-10 w-full rounded-lg border border-slateblue/10 bg-white px-3 text-[11px] outline-none focus:border-teal/50 disabled:opacity-60"
            >
              <option value="">
                {investmentsLoading ? "Loading investments..." : "Choose an investment"}
              </option>
              {investments.map((inv) => (
                <option key={inv.id} value={String(inv.id)}>
                  {inv.investment_name}
                  {inv.investment_product?.name ? ` — ${inv.investment_product.name}` : ""}
                </option>
              ))}
            </select>
            {noInvestments && (
              <p className="mt-1 text-[10px] text-burgundy">
                You have no active investments. Add an investment first.
              </p>
            )}
            {fieldErrors.investment_id && (
              <p className="mt-1 text-[10px] text-rose">{fieldErrors.investment_id}</p>
            )}
          </div>

          {/* Selected investment snapshot (from GET /investments) */}
          {selected && (
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slateblue/[.08] bg-paper/50 p-3">
              <div className="col-span-2 flex flex-wrap items-baseline justify-between gap-1">
                <span className="text-[12px] font-semibold text-slateblue">
                  {selected.investment_name}
                </span>
                <span className="text-[10px] text-slateblue/55">
                  {selected.investment_product?.name || "—"}
                </span>
              </div>
              <div>
                <div className="text-[9px] font-semibold uppercase tracking-wider text-slateblue/45">
                  Invested amount
                </div>
                <div className="mt-0.5 text-[13px] font-semibold text-slateblue">
                  {moneyExact.format(Number(selected.invested_amount || 0))}
                </div>
              </div>
              <div>
                <div className="text-[9px] font-semibold uppercase tracking-wider text-slateblue/45">
                  Current value
                </div>
                <div className="mt-0.5 text-[13px] font-semibold text-slateblue">
                  {moneyExact.format(Number(selected.current_value || 0))}
                </div>
              </div>
            </div>
          )}

          {/* Type */}
          <div>
            <span className="mb-1.5 block text-[9px] font-bold uppercase tracking-[.12em] text-slateblue/55">
              Transaction type
            </span>
            <div role="radiogroup" aria-label="Transaction type" className="grid grid-cols-2 gap-2">
              {TYPE_OPTIONS.map(({ value, label, hint, icon: Icon, active }) => {
                const isActive = form.type === value;
                return (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={isActive}
                    onClick={() => update("type", value)}
                    className={`flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-left transition ${
                      isActive
                        ? active
                        : "border-slateblue/10 text-slateblue/60 hover:bg-paper"
                    }`}
                  >
                    <Icon size={16} />
                    <span>
                      <span className="block text-[11px] font-semibold">{label}</span>
                      <span className="block text-[9px] opacity-70">{hint}</span>
                    </span>
                  </button>
                );
              })}
            </div>
            {fieldErrors.type && (
              <p className="mt-1 text-[10px] text-rose">{fieldErrors.type}</p>
            )}
          </div>

          {/* Contextual explanation */}
          {selected && form.type && (
            <div
              className={`flex items-start gap-2 rounded-lg px-3 py-2 text-[10px] leading-relaxed ${
                form.type === "WITHDRAW"
                  ? "bg-rose/10 text-burgundy"
                  : "bg-teal/10 text-deepteal"
              }`}
            >
              <Info size={13} className="mt-0.5 shrink-0" />
              {form.type === "WITHDRAW" ? (
                <span>
                  Maximum withdrawable:{" "}
                  <strong>{moneyExact.format(Number(selected.current_value || 0))}</strong>.
                  The current value drops by the amount withdrawn, and the invested
                  amount is reduced in the same proportion, so your return % is unchanged.
                </span>
              ) : (
                <span>
                  The amount you enter will be added to both the invested amount and
                  the current value of this investment.
                </span>
              )}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Field
                label="Amount (₹)"
                name="tx_amount"
                type="number"
                inputMode="decimal"
                min={TRANSACTION_RULES.minAmount}
                step="0.01"
                max={
                  form.type === "WITHDRAW" && selected
                    ? Number(selected.current_value || 0)
                    : undefined
                }
                value={form.amount}
                onChange={(e) => update("amount", e.target.value)}
                placeholder="0.00"
              />
              {form.type === "WITHDRAW" && selected && Number(selected.current_value) > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    update("amount", String(Number(selected.current_value).toFixed(2)))
                  }
                  className="mt-1 text-[10px] font-semibold text-teal hover:underline"
                >
                  Withdraw full value
                </button>
              )}
              {fieldErrors.amount && (
                <p className="mt-1 text-[10px] text-rose">{fieldErrors.amount}</p>
              )}
            </div>

            <div>
              <Field
                label="Transaction date"
                name="tx_date"
                type="date"
                max={todayDateOnly()}
                min={selected?.investment_date ? String(selected.investment_date).slice(0, 10) : undefined}
                value={form.transaction_date}
                onChange={(e) => update("transaction_date", e.target.value)}
              />
              {fieldErrors.transaction_date && (
                <p className="mt-1 text-[10px] text-rose">{fieldErrors.transaction_date}</p>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="tx_remarks"
              className="mb-1.5 flex justify-between text-[9px] font-bold uppercase tracking-[.12em] text-slateblue/55"
            >
              <span>Remarks (optional)</span>
              <span className="font-semibold normal-case tracking-normal text-slateblue/40">
                {form.remarks.length}/{TRANSACTION_RULES.remarksMaxLength}
              </span>
            </label>
            <textarea
              id="tx_remarks"
              rows={2}
              maxLength={TRANSACTION_RULES.remarksMaxLength}
              value={form.remarks}
              onChange={(e) => update("remarks", e.target.value)}
              placeholder="e.g. Monthly top-up"
              className="w-full rounded-lg border border-slateblue/10 bg-paper/60 px-3 py-2 text-[11px] outline-none transition placeholder:text-slateblue/30 focus:border-teal/50 focus:bg-white"
            />
            {fieldErrors.remarks && (
              <p className="mt-1 text-[10px] text-rose">{fieldErrors.remarks}</p>
            )}
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg bg-rose/10 px-3 py-2 text-[10px] text-burgundy"
            >
              {error}
            </div>
          )}

          <div className="mt-1 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="rounded-lg border border-slateblue/10 px-4 py-2 text-[10px] font-semibold text-slateblue/60 hover:bg-paper disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy || noInvestments || investmentsLoading}
              className="flex items-center gap-2 rounded-lg bg-deepteal px-4 py-2 text-[10px] font-semibold text-white hover:bg-slateblue disabled:opacity-50"
            >
              {busy && <LoaderCircle size={13} className="animate-spin" />}
              {busy ? "Recording..." : "Record transaction"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
