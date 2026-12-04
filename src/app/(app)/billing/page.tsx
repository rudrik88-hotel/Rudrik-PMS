"use client";

import * as React from "react";
import Link from "next/link";
import { Receipt, UtensilsCrossed, FileText, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth/context";
import { PageHeader } from "@/components/shared/page-header";
import { LoadingState, ErrorState } from "@/components/ui/states";
import {
  UnifiedBill,
  UnifiedBillingKPIs,
  GuestFolio,
  Invoice,
  FolioPayment,
} from "@/lib/billing/types";
import { UnifiedBillsView } from "@/components/billing/unified-bills-view";
import { RoutePermissionGuard } from "@/components/auth/route-permission-guard";
import { getCachedData, invalidateCache } from "@/lib/cache/pms-data-cache";
import { loadBillingSnapshot, type BillingSnapshot } from "@/lib/cache/route-loaders";

export default function BillingPage() {
  return (
    <RoutePermissionGuard permission="billing.view" moduleName="Billing & Invoicing">
      <BillingPageContent />
    </RoutePermissionGuard>
  );
}

const EMPTY_BILLING_KPIS: UnifiedBillingKPIs = {
  todayRevenue: 0,
  outstandingBalance: 0,
  openFoliosCount: 0,
  settledFoliosCount: 0,
  todayPaymentsCount: 0,
  todayRefundsTotal: 0,
  totalBilledAmount: 0,
  posSalesTotal: 0,
  posOrdersCount: 0,
  qrOrdersTotal: 0,
  qrOrdersCount: 0,
  folioChargesTotal: 0,
  folioChargesCount: 0,
  invoicesTotal: 0,
  invoicesCount: 0,
};

function BillingPageContent() {
  const { currentProperty, loading: authLoading } = useAuth();
  const activePropertyId = currentProperty?.property_id;
  const initialCache = activePropertyId
    ? getCachedData<BillingSnapshot>("billing", activePropertyId, "default")
    : undefined;

  const [loading, setLoading] = React.useState(!initialCache);
  const [error, setError] = React.useState<string | null>(null);
  const [kpis, setKpis] = React.useState<UnifiedBillingKPIs>(() => initialCache?.kpis ?? EMPTY_BILLING_KPIS);
  const [bills, setBills] = React.useState<UnifiedBill[]>(() => initialCache?.bills ?? []);
  const [recentFolios, setRecentFolios] = React.useState<GuestFolio[]>(() => initialCache?.folios ?? []);
  const [recentInvoices, setRecentInvoices] = React.useState<Invoice[]>(() => initialCache?.invoices ?? []);
  const [recentPayments, setRecentPayments] = React.useState<FolioPayment[]>(() => initialCache?.payments ?? []);

  const loadData = React.useCallback(async (force = false) => {
    if (!activePropertyId) {
      setLoading(false);
      return;
    }

    const cached = !force
      ? getCachedData<BillingSnapshot>("billing", activePropertyId, "default")
      : undefined;
    if (cached) {
      setBills(cached.bills);
      setKpis(cached.kpis);
      setRecentFolios(cached.folios);
      setRecentInvoices(cached.invoices);
      setRecentPayments(cached.payments);
      setLoading(false);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      const snap = await loadBillingSnapshot(activePropertyId, force);
      setBills(snap.bills);
      setKpis(snap.kpis);
      setRecentFolios(snap.folios);
      setRecentInvoices(snap.invoices);
      setRecentPayments(snap.payments);
    } catch (err: unknown) {
      if (!cached) {
        setError(err instanceof Error ? err.message : "Failed to load billing dashboard.");
      }
    } finally {
      setLoading(false);
    }
  }, [activePropertyId]);

  const handleForceRefresh = React.useCallback(() => {
    invalidateCache(activePropertyId, "billing");
    void loadData(true);
  }, [activePropertyId, loadData]);

  React.useEffect(() => {
    let isMounted = true;
    if (!authLoading) {
      if (activePropertyId) {
        void Promise.resolve().then(() => {
          if (!isMounted) return;
          loadData();
        });
      } else {
        setLoading(false);
      }
    }
    return () => {
      isMounted = false;
    };
  }, [authLoading, activePropertyId, loadData]);

  if (authLoading || (loading && !bills.length && !recentFolios.length)) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Billing & Financial Ledger"
          description="Master billing hub: POS counter bills, guest QR orders, room stay charges, and tax receipts."
          breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Billing" }]}
        />
        <LoadingState message="Loading hotel bills and ledger..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Billing & Financial Ledger"
          description="Master billing hub: POS counter bills, guest QR orders, room stay charges, and tax receipts."
          breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Billing" }]}
        />
        <ErrorState description={error} onRetry={() => void loadData()} />
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12">
      {/* ── LUXURY BILLING HERO BANNER ── */}
      <div
        className="relative overflow-hidden rounded-[var(--radius-2xl)] px-7 pt-7 pb-6 border border-white/10 shadow-2xl"
        style={{
          background: "linear-gradient(155deg, #18080C 0%, #200B10 55%, #421420 100%)",
          boxShadow: "0 16px 48px rgba(13,24,48,0.22), 0 4px 12px rgba(13,24,48,0.12)",
        }}
      >
        {/* Ambient radial glows */}
        <div
          className="absolute -top-20 -right-20 h-64 w-64 rounded-full pointer-events-none"
          style={{ background: "radial-gradient(circle, rgba(164,36,59,0.26) 0%, transparent 70%)" }}
        />
        <div
          className="absolute bottom-0 left-0 h-40 w-80 rounded-full pointer-events-none"
          style={{ background: "radial-gradient(circle, rgba(214,168,90,0.16) 0%, transparent 70%)" }}
        />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div>
            {/* Tag */}
            <div
              className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] px-2.5 py-1 rounded-full border mb-3"
              style={{
                color: "var(--brand-gold)",
                borderColor: "rgba(214,168,90,0.35)",
                background: "rgba(214,168,90,0.12)",
              }}
            >
              <Receipt className="h-3.5 w-3.5" />
              Bills, Folios &amp; Payments
            </div>

            <h1 className="font-serif text-3xl sm:text-4xl font-black text-white tracking-tight leading-tight">
              Billing &amp; Financial Ledger
              <span className="block text-white/70 text-sm font-sans font-normal mt-1">
                Room Stay Bills, Restaurant Orders, QR Bills, Payments &amp; GST Invoices
              </span>
            </h1>

            <div className="flex items-center gap-4 mt-4 flex-wrap text-sm text-white/85">
              <div>
                <span className="font-bold text-white">{bills.length}</span> total bills
              </div>
              <span className="text-white/25">·</span>
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                <span><span className="font-bold text-white">₹{kpis.todayRevenue.toLocaleString("en-IN")}</span> received today</span>
              </div>
              <span className="text-white/25">·</span>
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                <span><span className="font-bold text-white">{kpis.openFoliosCount}</span> open stays</span>
              </div>
              <span className="text-white/25">·</span>
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                <span><span className="font-bold text-white">₹{kpis.outstandingBalance.toLocaleString("en-IN")}</span> pending due</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link href="/billing/invoices">
              <Button variant="ghost" size="md" className="text-white/95 hover:text-white hover:bg-white/10 border border-white/20 h-10">
                <FileText className="h-4 w-4 mr-1.5" />
                Tax Invoices
              </Button>
            </Link>
            <Link href="/expenses">
              <Button variant="ghost" size="md" className="text-white/95 hover:text-white hover:bg-white/10 border border-white/20 h-10">
                <Wallet className="h-4 w-4 mr-1.5" />
                Expenses
              </Button>
            </Link>
            <Link href="/pos">
              <Button size="md" className="h-10 px-5 font-bold bg-[#E6CA8B] text-[#18080C] hover:bg-[#D4AF37]">
                <UtensilsCrossed className="h-4 w-4 mr-1.5" />
                Food Billing
              </Button>
            </Link>
          </div>
        </div>
      </div>

      <UnifiedBillsView
        propertyId={activePropertyId || ""}
        propertyName={currentProperty?.property_name || "Rudrik Hotel PMS"}
        kpis={kpis}
        bills={bills}
        recentFolios={recentFolios}
        recentInvoices={recentInvoices}
        recentPayments={recentPayments}
        onRefresh={handleForceRefresh}
      />
    </div>
  );
}

