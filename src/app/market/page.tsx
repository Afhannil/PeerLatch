"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Plus,
  Search,
  ShieldCheck,
} from "lucide-react";
import { RailLogo, TokenLogo } from "@/components/BrandMarks";
import { formatMoney, formatShortAddress } from "@/lib/clipboard";
import type { EscrowOrder } from "@/lib/types";

interface DeskMetrics {
  totalOrders: number;
  openCount: number;
  lockedCount: number;
  releasedCount: number;
  totalVolumeFiat: number;
  settledVolumeFiat: number;
  uniqueNullifiers: number;
}

function MarketInner() {
  const searchParams = useSearchParams();
  const [orders, setOrders] = useState<EscrowOrder[]>([]);
  const [metrics, setMetrics] = useState<DeskMetrics | null>(null);
  const [loading, setLoading] = useState(true);

  const [query, setQuery] = useState("");
  const [rail, setRail] = useState(searchParams.get("rail") || "all");
  const [asset, setAsset] = useState(searchParams.get("asset") || "all");
  const [status, setStatus] = useState("all");

  useEffect(() => {
    fetch("/api/orders")
      .then((r) => r.json())
      .then((d: { orders?: EscrowOrder[]; metrics?: DeskMetrics }) => {
        if (Array.isArray(d.orders)) setOrders(d.orders);
        if (d.metrics) setMetrics(d.metrics);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter((o) => {
      if (rail !== "all" && o.rail !== rail) return false;
      if (asset !== "all" && o.cryptoAsset !== asset) return false;
      if (status !== "all" && o.status !== status) return false;
      if (
        q &&
        !o.id.toLowerCase().includes(q) &&
        !o.sellerName.toLowerCase().includes(q) &&
        !o.railLabel.toLowerCase().includes(q) &&
        !o.sellerAddress.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [orders, query, rail, asset, status]);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-12 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="text-[12.5px] font-extrabold uppercase tracking-wider text-[#FF4D00]">
            P2P Escrow Liquidity Desk
          </div>
          <h1 className="font-display text-[34px] sm:text-[40px] font-bold tracking-tight text-[#0F172A]">
            Live Settlement Orderbook
          </h1>
          <p className="text-[15px] text-[#475569]">
            Lock any funded escrow offer, transfer fiat on the seller rail, and
            submit a Primus zkTLS receipt to unlock crypto immediately.
          </p>
        </div>

        <Link
          href="/create"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF4D00] px-5 py-3 text-[14.5px] font-bold text-white shadow-xs hover:bg-[#E04300] transition shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Create Escrow Offer</span>
        </Link>
      </div>

      {/* Live Desk Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: "Open Offers Ready",
            value: String(metrics?.openCount ?? 0),
            accent: "text-[#FF4D00]",
          },
          {
            label: "Active Locked Deals",
            value: String(metrics?.lockedCount ?? 0),
            accent: "text-[#0F4C5C]",
          },
          {
            label: "Verified Releases",
            value: String(metrics?.releasedCount ?? 0),
            accent: "text-[#0F172A]",
          },
          {
            label: "Settled Volume",
            value: `$${(metrics?.settledVolumeFiat ?? 0).toLocaleString("en-US")}`,
            accent: "text-[#0F172A]",
          },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs"
          >
            <div className="text-[12px] font-bold text-[#64748B]">
              {stat.label}
            </div>
            <div className={`mt-1 font-display text-[26px] font-bold tabular-nums ${stat.accent}`}>
              {stat.value}
            </div>
          </div>
        ))}
      </div>

      {/* Multi Filter Bar */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 grid grid-cols-1 md:grid-cols-12 gap-3 shadow-2xs">
        <div className="md:col-span-5 relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#94A3B8]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by Order ID, seller name, or 0x wallet..."
            className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pl-10 pr-4 py-2.5 text-[14px] outline-none focus:border-[#0F172A] focus:bg-white"
          />
        </div>

        <div className="md:col-span-3">
          <select
            value={rail}
            onChange={(e) => setRail(e.target.value)}
            className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-[13.5px] font-bold text-[#0F172A] outline-none focus:border-[#0F172A]"
          >
            <option value="all">All Payment Rails</option>
            <option value="wise">Wise</option>
            <option value="revolut">Revolut</option>
            <option value="paypal">PayPal</option>
            <option value="binancepay">Binance Pay</option>
          </select>
        </div>

        <div className="md:col-span-2">
          <select
            value={asset}
            onChange={(e) => setAsset(e.target.value)}
            className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-[13.5px] font-bold text-[#0F172A] outline-none focus:border-[#0F172A]"
          >
            <option value="all">All Assets</option>
            <option value="USDC">USDC</option>
            <option value="USDT">USDT</option>
            <option value="ETH">ETH</option>
          </select>
        </div>

        <div className="md:col-span-2">
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-[13.5px] font-bold text-[#0F172A] outline-none focus:border-[#0F172A]"
          >
            <option value="all">All States</option>
            <option value="OPEN">Open Offers</option>
            <option value="LOCKED">Locked Deals</option>
            <option value="RELEASED">Settled</option>
          </select>
        </div>
      </div>

      {/* Cards Grid */}
      {loading ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-14 text-center font-semibold text-[#64748B]">
          Loading P2P escrow orderbook...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-14 text-center space-y-2">
          <div className="font-display text-[18px] font-bold text-[#0F172A]">
            No escrow orders matched your filters
          </div>
          <p className="text-[14px] text-[#64748B]">
            Reset your filters or open a brand new P2P escrow offer.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((ord) => (
            <div
              key={ord.id}
              className="flex flex-col justify-between rounded-[22px] border border-[#E2E8F0] bg-white p-6 shadow-2xs transition hover:border-[#0F172A] hover:shadow-md space-y-5"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[12px] font-bold text-[#0F4C5C] bg-[#F0F9FF] border border-[#E0F2FE] px-2.5 py-0.5 rounded-lg">
                      {ord.id}
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-0.5 text-[12px] font-bold text-[#0F172A]">
                      <RailLogo rail={ord.rail} size={14} />
                      <span>{ord.railLabel}</span>
                    </span>
                  </div>
                  {ord.status === "OPEN" ? (
                    <span className="inline-flex items-center gap-1 text-[12px] font-bold text-[#047857]">
                      <span className="h-2 w-2 rounded-full bg-[#10B981]" />
                      <span>Open</span>
                    </span>
                  ) : ord.status === "LOCKED" ? (
                    <span className="inline-flex items-center gap-1 text-[12px] font-bold text-[#B45309]">
                      <Clock className="h-3.5 w-3.5" />
                      <span>Locked</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[12px] font-bold text-[#334155]">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#0F4C5C]" />
                      <span>Settled</span>
                    </span>
                  )}
                </div>

                <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 flex items-center justify-between">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                      Crypto Locked
                    </div>
                    <div className="mt-1 inline-flex items-center gap-2 font-mono text-[19px] font-bold text-[#0F172A] tabular-nums">
                      <TokenLogo asset={ord.cryptoAsset} size={20} />
                      <span>
                        {ord.cryptoAmount.toLocaleString("en-US")} {ord.cryptoAsset}
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                      Fiat Due
                    </div>
                    <div className="mt-1 font-mono text-[17px] font-bold text-[#FF4D00] tabular-nums">
                      {formatMoney(ord.fiatAmount, ord.fiatCurrency)} {ord.fiatCurrency}
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5 text-[13px]">
                  <div className="flex items-center justify-between">
                    <span className="text-[#64748B] font-medium">Seller Desk</span>
                    <span className="font-bold text-[#0F172A]">{ord.sellerName}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#64748B] font-medium">Seller Wallet</span>
                    <span className="font-mono text-[12px] text-[#0F172A]">
                      {formatShortAddress(ord.sellerAddress)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#64748B] font-medium">Lock Window</span>
                    <span className="font-semibold text-[#0F172A]">
                      {ord.lockDurationMinutes} Minutes
                    </span>
                  </div>
                </div>

                <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-3 py-2 flex items-center gap-2 text-[11.5px] font-semibold text-[#334155]">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#0F4C5C]" />
                  <span className="truncate">{ord.conditionDisplay}</span>
                </div>
              </div>

              <Link
                href={`/orders/${ord.id}`}
                className={`w-full inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-[14px] font-bold transition ${
                  ord.status === "OPEN"
                    ? "bg-[#FF4D00] text-white hover:bg-[#E04300]"
                    : "bg-[#0B1220] text-white hover:bg-[#1E293B]"
                }`}
              >
                <span>
                  {ord.status === "OPEN"
                    ? "Take Offer and Lock"
                    : ord.status === "LOCKED"
                    ? "Enter Active Deal Room"
                    : "Inspect Settlement Receipt"}
                </span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function MarketPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-20 text-center font-semibold text-[#64748B]">
          Loading Settlement Orderbook...
        </div>
      }
    >
      <MarketInner />
    </Suspense>
  );
}
