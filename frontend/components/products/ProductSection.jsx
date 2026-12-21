import { Compass, Landmark } from "lucide-react";

/**
 * ProductSection — Displays the investment product catalogue fetched from `GET /products`.
 * Handles loading skeletons, error retry state, empty catalogue, and active/paused badges.
 */
export default function ProductSection({ products, loading, error, onRetry, onSelectProduct }) {
  return (
    <div className="rounded-2xl border border-slateblue/[.08] bg-white shadow-soft">
      <div className="flex items-center justify-between border-b border-slateblue/[.07] px-5 py-4">
        <div>
          <h3 className="display text-[16px] font-medium text-slateblue">
            Investment universe
          </h3>
          <p className="mt-0.5 text-[11px] text-slateblue/45">
            Products available in for you
          </p>
        </div>
        <div className="grid h-8 w-8 place-items-center rounded-lg bg-teal/10 text-teal">
          <Compass size={15} />
        </div>
      </div>

      {loading ? (
        <div className="space-y-3 p-5">
          <div className="h-10 animate-pulse rounded-lg bg-paper" />
          <div className="h-10 animate-pulse rounded-lg bg-paper" />
          <div className="h-10 animate-pulse rounded-lg bg-paper" />
        </div>
      ) : error ? (
        <div className="px-5 py-7 text-center">
          <p className="text-[10px] text-burgundy">{error}</p>
          <button
            onClick={onRetry}
            className="mt-2 text-[10px] font-bold text-teal"
          >
            Try again
          </button>
        </div>
      ) : products.length === 0 ? (
        <div className="px-5 py-8 text-center text-[10px] text-slateblue/45">
          No products are available yet.
        </div>
      ) : (
        <ul className="divide-y divide-slateblue/[.06]">
          {products.map((p, i) => (
            <li key={p.id} className="border-b border-slateblue/[.06] last:border-0">
              <button
                type="button"
                onClick={() => onSelectProduct?.(p)}
                disabled={p.is_active === false || !onSelectProduct}
                aria-label={`Add an investment in ${p.name}`}
                className="flex w-full items-center gap-3 px-5 py-3.5 text-left transition hover:bg-paper/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal disabled:cursor-not-allowed disabled:opacity-60"
              >
              <div
                className={`grid h-8 w-8 place-items-center rounded-lg ${
                  i % 2 ? "bg-rose/10 text-rose" : "bg-teal/10 text-teal"
                }`}
              >
                <Landmark size={14} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[10px] font-bold text-slateblue">
                  {p.name}
                </div>
                <div className="mt-0.5 truncate text-[9px] text-slateblue/45">
                  {p.description || p.code}
                </div>
              </div>
              <span
                className={`rounded-full px-2 py-1 text-[8px] font-bold ${
                  p.is_active
                    ? "bg-teal/10 text-teal"
                    : "bg-slateblue/8 text-slateblue/40"
                }`}
              >
                {p.is_active ? "Available" : "Paused"}
              </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
