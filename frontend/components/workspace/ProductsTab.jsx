import ProductSection from "../products/ProductSection";

/**
 * ProductsTab — Dedicated view wrapper for exploring the WealthTrack product catalogue.
 */
export default function ProductsTab({
  products,
  productsLoading,
  productsError,
  onRetryProducts,
  onSelectProduct,
}) {
  return (
    <>
      <div className="mb-6">
        <div className="text-[11px] font-bold uppercase tracking-[.17em] text-teal">
          Explore
        </div>
        <h1 className="display mt-1 text-[28px] font-medium text-slateblue">
          Investment products
        </h1>
        <p className="mt-1 text-[11px] text-slateblue/50">
          The catalogue available through your WealthTrack API.
        </p>
      </div>

      <ProductSection
        products={products}
        loading={productsLoading}
        error={productsError}
        onRetry={onRetryProducts}
        onSelectProduct={onSelectProduct}
      />
    </>
  );
}
