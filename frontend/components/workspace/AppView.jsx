"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, LockKeyhole } from "lucide-react";
import { api, fetchDashboard, fetchPortfolio, updateProfile } from "../../lib/api";
import { getPanStatus } from "../../lib/constants";
import Header from "../layout/Header";
import Sidebar from "../layout/Sidebar";
import InvestmentModal from "../investments/InvestmentModal";
import InvestmentDetailModal from "../investments/InvestmentDetailModal";
import TransactionModal from "../transactions/TransactionModal";
import InvestmentsTab from "./InvestmentsTab";
import OverviewTab from "./OverviewTab";
import PortfolioTab from "./PortfolioTab";
import ProductsTab from "./ProductsTab";
import ProfileTab from "./ProfileTab";
import ReportsTab from "./ReportsTab";
import TransactionsTab from "./TransactionsTab";

/**
 * AppView — Main authenticated workspace container.
 * Coordinates active tab navigation, product catalogue loading, profile refresh
 * and updates, the Add Investment / Record Transaction modals, and toast notifications.
 */
export default function AppView({ user, token, onSignOut, onUserUpdated }) {
  const [current, setCurrent] = useState("Overview");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [initialProductId, setInitialProductId] = useState("");
  const [selectedInvestmentId, setSelectedInvestmentId] = useState(null);
  const [toast, setToast] = useState("");
  const [profile, setProfile] = useState(user || null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [profileMessage, setProfileMessage] = useState("");
  // Set when the user leaves Add Investment to add a PAN; reopens the dialog after saving.
  const [resumeInvestmentAfterPan, setResumeInvestmentAfterPan] = useState(false);
  const [investments, setInvestments] = useState([]);
  const [investmentsLoading, setInvestmentsLoading] = useState(false);
  const [investmentsError, setInvestmentsError] = useState("");
  const [dashboard, setDashboard] = useState(null);
  const [dashboardLoading, setDashboardLoading] = useState(false);
  const [dashboardError, setDashboardError] = useState("");
  const [portfolio, setPortfolio] = useState(null);
  const [portfolioLoading, setPortfolioLoading] = useState(false);
  const [portfolioError, setPortfolioError] = useState("");
  // Transaction modal: null = closed, { investmentId } = open (investmentId may be null).
  const [txModal, setTxModal] = useState(null);
  // Bumped when the transaction ledger changes, so history / detail views re-fetch.
  const [historyRefreshKey, setHistoryRefreshKey] = useState(0);
  const [detailRefreshKey, setDetailRefreshKey] = useState(0);
  // Bumped whenever balances change, so the Reports tab re-fetches.
  const [reportRefreshKey, setReportRefreshKey] = useState(0);

  async function loadProducts() {
    setProductsLoading(true);
    setProductsError("");
    try {
      const data = await api("/products");
      setProducts(data?.products || []);
    } catch (e) {
      setProductsError(e.message);
    } finally {
      setProductsLoading(false);
    }
  }

  useEffect(() => {
    loadProducts();
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(""), 3500);
    return () => clearTimeout(id);
  }, [toast]);

  const activeProducts = useMemo(
    () => products.filter((p) => p.is_active !== false),
    [products]
  );

  async function refreshProfile(showSuccessMessage = false) {
    if (!token) return;
    setProfileLoading(true);
    setProfileError("");
    if (showSuccessMessage) setProfileMessage("");
    try {
      const data = await api("/profile", { token });
      if (data?.user) {
        setProfile(data.user);
      }
      if (showSuccessMessage) {
        setProfileMessage("Profile verified with your account.");
      }
    } catch (e) {
      setProfileError(e.message);
    } finally {
      setProfileLoading(false);
    }
  }

  async function loadInvestments() {
    if (!token) return;
    setInvestmentsLoading(true);
    setInvestmentsError("");
    try {
      const res = await api("/investments?limit=100", { token });
      const list = Array.isArray(res?.data) ? res.data : res?.data?.investments || [];
      setInvestments(list);
    } catch (e) {
      setInvestmentsError(e.message);
    } finally {
      setInvestmentsLoading(false);
    }
  }

  async function loadDashboard() {
    if (!token) return;
    setDashboardLoading(true);
    setDashboardError("");
    try {
      const res = await fetchDashboard(token);
      setDashboard(res?.data || null);
    } catch (e) {
      setDashboardError(e.message);
    } finally {
      setDashboardLoading(false);
    }
  }

  async function loadPortfolio() {
    if (!token) return;
    setPortfolioLoading(true);
    setPortfolioError("");
    try {
      const res = await fetchPortfolio(token);
      setPortfolio(res?.data || null);
    } catch (e) {
      setPortfolioError(e.message);
    } finally {
      setPortfolioLoading(false);
    }
  }

  // PUT /profile. Throws on failure so ProfileTab can show the error inline.
  async function saveProfile(changes) {
    const res = await updateProfile(token, changes);
    const updated = res?.data?.user;
    if (updated) {
      setProfile(updated); // includes pan_no, so the PAN check below is current
      setProfileError("");
      setProfileMessage("");
      onUserUpdated?.(updated); // sidebar + header + stored session, token unchanged
    }
    if (resumeInvestmentAfterPan && getPanStatus(updated) === "ok") {
      // The user came from "Add PAN" in the Add Investment dialog: take them back.
      setResumeInvestmentAfterPan(false);
      setShowModal(true);
      setToast("PAN saved. You can now add your investment.");
    } else {
      setToast("Profile updated successfully.");
    }
    return updated;
  }

  // "Add PAN in profile" from the Add Investment dialog.
  function goToAddPan() {
    setShowModal(false);
    setResumeInvestmentAfterPan(true);
    setCurrent("Profile");
    refreshProfile(false); // make sure the form starts from the saved PAN state
  }

  // Leaving Profile (or cancelling the edit) drops the "return to Add Investment" step.
  function navigate(tab) {
    if (tab !== "Profile") setResumeInvestmentAfterPan(false);
    setCurrent(tab);
  }

  function refreshAllWealthData() {
    loadInvestments();
    loadDashboard();
    loadPortfolio();
    setReportRefreshKey((k) => k + 1);
  }

  // After INVEST/WITHDRAW: every balance shown in the app is re-read from the backend.
  function handleTransactionRecorded() {
    refreshAllWealthData();
    setHistoryRefreshKey((k) => k + 1);
    setDetailRefreshKey((k) => k + 1);
  }

  const openTransactionModal = (investmentId = null) => setTxModal({ investmentId });

  useEffect(() => {
    refreshProfile(false);
    refreshAllWealthData();
  }, [token]);

  return (
    <div className="min-h-screen">
      <Sidebar
        current={current}
        setCurrent={navigate}
        user={user}
        onSignOut={onSignOut}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
      />

      <div className="min-h-screen lg:pl-[252px]">
        <Header
          current={current}
          user={user}
          onAdd={() => setShowModal(true)}
          setMobileOpen={setMobileOpen}
        />

        <main key={current} className="mx-auto max-w-[1320px] animate-workspace-enter px-5 py-7 md:px-9 md:py-9">
          {current === "Overview" && (
            <OverviewTab
              dashboard={dashboard}
              dashboardLoading={dashboardLoading}
              dashboardError={dashboardError}
              onRetryDashboard={loadDashboard}
              products={products}
              productsLoading={productsLoading}
              productsError={productsError}
              onAdd={() => setShowModal(true)}
              onNavigate={navigate}
              onRetryProducts={loadProducts}
              onSelectProduct={(product) => {
                setInitialProductId(String(product.id));
                setShowModal(true);
              }}
            />
          )}

          {current === "Investments" && (
            <InvestmentsTab
              investments={investments}
              products={activeProducts}
              loading={investmentsLoading}
              error={investmentsError}
              onRetry={loadInvestments}
              onAdd={() => setShowModal(true)}
              onSelect={(id) => setSelectedInvestmentId(id)}
            />
          )}

          {current === "Transactions" && (
            <TransactionsTab
              token={token}
              investments={investments}
              refreshKey={historyRefreshKey}
              onAdd={() => openTransactionModal()}
              onSelectInvestment={(id) => setSelectedInvestmentId(id)}
            />
          )}

          {current === "Portfolio" && (
            <PortfolioTab
              portfolio={portfolio}
              loading={portfolioLoading}
              error={portfolioError}
              onRetry={loadPortfolio}
              onAdd={() => setShowModal(true)}
            />
          )}

          {current === "Reports" && (
            <ReportsTab
              token={token}
              refreshKey={reportRefreshKey}
              onAdd={() => setShowModal(true)}
            />
          )}

          {current === "Products" && (
            <ProductsTab
              products={products}
              productsLoading={productsLoading}
              productsError={productsError}
              onRetryProducts={loadProducts}
              onSelectProduct={(product) => {
                setInitialProductId(String(product.id));
                setShowModal(true);
              }}
            />
          )}

          {current === "Profile" && (
            <ProfileTab
              profile={profile}
              loading={profileLoading}
              error={profileError}
              profileMessage={profileMessage}
              onRefreshProfile={() => refreshProfile(true)}
              onSaveProfile={saveProfile}
              addPanRequested={resumeInvestmentAfterPan}
              onCancelEdit={() => setResumeInvestmentAfterPan(false)}
            />
          )}

          <footer className="mt-8 flex items-center justify-between border-t border-slateblue/10 pt-4 text-[9px] text-slateblue/35">
            <span>Thoughtfully built for your financial life</span>
            <span className="flex items-center gap-1.5">
              <LockKeyhole size={10} />
              Protected workspace
            </span>
          </footer>
        </main>
      </div>

      {showModal && (
        <InvestmentModal
          products={activeProducts}
          initialProductId={initialProductId}
          token={token}
          onClose={() => {
            setShowModal(false);
            setInitialProductId("");
          }}
          panStatus={getPanStatus(profile)}
          onAddPan={goToAddPan}
          onCreated={() => {
            // A new investment also creates its initial INVEST transaction.
            refreshAllWealthData();
            setHistoryRefreshKey((k) => k + 1);
          }}
          notify={setToast}
        />
      )}

      {selectedInvestmentId && (
        <InvestmentDetailModal
          investmentId={selectedInvestmentId}
          token={token}
          refreshKey={detailRefreshKey}
          onRecordTransaction={(id) => openTransactionModal(id)}
          onClose={() => setSelectedInvestmentId(null)}
          onUpdated={(msg) => {
            refreshAllWealthData();
            setHistoryRefreshKey((k) => k + 1);
            if (msg) setToast(msg);
          }}
          onDeleted={(deletedId, msg) => {
            setSelectedInvestmentId(null);
            setInvestments((prev) => prev.filter((item) => item.id !== deletedId));
            refreshAllWealthData();
            setHistoryRefreshKey((k) => k + 1);
            if (msg) setToast(msg);
          }}
        />
      )}

      {txModal && (
        <TransactionModal
          investments={investments}
          investmentsLoading={investmentsLoading && investments.length === 0}
          token={token}
          initialInvestmentId={txModal.investmentId}
          onClose={() => setTxModal(null)}
          onRecorded={handleTransactionRecorded}
          notify={setToast}
        />
      )}

      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-[60] flex items-center gap-2 rounded-xl bg-deepteal px-4 py-3 text-[10px] font-semibold text-white shadow-xl animate-toast-slide"
        >
          <span className="grid h-5 w-5 place-items-center rounded-full bg-teal">
            <Check size={12} />
          </span>
          {toast}
        </div>
      )}
    </div>
  );
}
