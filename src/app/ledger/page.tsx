"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  Download,
  FileJson,
  Fingerprint,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import type { EscrowOrder } from "@/lib/types";
import { formatMoney, formatShortAddress } from "@/lib/clipboard";

interface LedgerPayload {
  metrics: {
    totalOrders: number;
    openCount: number;
    lockedCount: number;
    releasedCount: number;
    totalVolumeFiat: number;
    settledVolumeFiat: number;
    uniqueNullifiers: number;
  };
  nullifiers: string[];
  orders: EscrowOrder[];
}

export default function LedgerPage() {
  const [data, setData] = useState<LedgerPayload | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [inspected, setInspected] = useState<EscrowOrder | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/ledger")
      .then((r) => r.json())
      .then((d: LedgerPayload) => setData(d))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const list = data?.orders || [];
    const q = query.trim().toLowerCase();
    return list.filter((o) => {
      if (statusFilter !== "ALL" && o.status !== statusFilter) return false;
      if (
        q &&
        !o.id.toLowerCase().includes(q) &&
        !o.sellerName.toLowerCase().includes(q) &&
        !(o.buyerName || "").toLowerCase().includes(q) &&
        !(o.settlement?.paymentNullifier || "").toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [data, query, statusFilter]);

  const exportJson = () => {
    if (!data) return;
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "peerlatch-audit-ledger.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-12 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-[12.5px] font-extrabold uppercase tracking-wider text-[#FF4D00]">
            <Fingerprint className="h-4 w-4" />
            <span>Public Verification Registry</span>
          </div>
          <h1 className="font-display text-[32px] sm:text-[38px] font-bold tracking-tight text-[#16100C]">
            Settlement Audit Ledger & Nullifiers
          </h1>
          <p className="text-[15px] text-[#5C4B41]">
            Verify every settled escrow receipt, inspect burned payment
            nullifiers preventing replay attacks, and export auditable CSV logs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={exportJson}
            className="inline-flex items-center gap-2 rounded-xl border border-[#E8D1C3] bg-white px-4 py-2.5 text-[13.5px] font-bold text-[#16100C] hover:border-[#FF4D00]"
          >
            <FileJson className="h-4 w-4 text-[#FF4D00]" />
            <span>Export JSON</span>
          </button>
          <a
            href="/api/ledger?format=csv"
            className="inline-flex items-center gap-2 rounded-xl bg-[#FF4D00] px-4 py-2.5 text-[13.5px] font-bold text-white hover:bg-[#E04300]"
          >
            <Download className="h-4 w-4" />
            <span>Export CSV</span>
          </a>
        </div>
      </div>

      {/* Burned Nullifiers Strip */}
      <div className="rounded-[22px] bg-[#16100C] border border-[#3B281D] p-5 text-white space-y-3">
        <div className="flex items-center justify-between">
          <div className="inline-flex items-center gap-2 text-[13px] font-bold text-[#FF8A4C]">
            <ShieldCheck className="h-4.5 w-4.5" />
            <span>Burned Payment Nullifiers (Replay Protected)</span>
          </div>
          <span className="font-mono text-[12px] text-[#CBBAB0]">
            {data?.nullifiers.length ?? 0} Recorded
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          {(data?.nullifiers || []).map((nf) => (
            <span
              key={nf}
              className="rounded-lg border border-[#3B281D] bg-[#211711] px-3 py-1 font-mono text-[11.5px] text-[#FFE8DB]"
            >
              {nf.slice(0, 18)}...{nf.slice(-8)}
            </span>
          ))}
        </div>
      </div>

      {/* Search & Status Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#857064]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search order ID, desk, or nullifier hash..."
            className="w-full rounded-xl border border-[#E8D1C3] bg-white pl-10 pr-4 py-2.5 text-[14px] outline-none focus:border-[#FF4D00]"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {["ALL", "OPEN", "LOCKED", "RELEASED"].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-xl px-4 py-2 text-[13px] font-bold transition ${
                statusFilter === st
                  ? "bg-[#16100C] text-white"
                  : "bg-white border border-[#F0DFD4] text-[#5C4B41] hover:border-[#16100C]"
              }`}
            >
              {st === "ALL" ? "All Orders" : st}
            </button>
          ))}
        </div>
      </div>

      {/* Audit Table */}
      <div className="overflow-x-auto rounded-[22px] border border-[#F0DFD4] bg-white shadow-2xs">
        <table className="w-full min-w-[780px] text-left text-[14px]">
          <thead>
            <tr className="border-b border-[#F0DFD4] bg-[#FFF6F0] text-[11.5px] font-extrabold uppercase tracking-wider text-[#6E5B50]">
              <th className="px-5 py-4">Order</th>
              <th className="px-5 py-4">Escrow Pair</th>
              <th className="px-5 py-4">Counterparties</th>
              <th className="px-5 py-4">Status</th>
              <th className="px-5 py-4 text-right">Audit</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F3E4DA]">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-5 py-10 text-center font-semibold text-[#6E5B50]">
                  Loading settlement ledger...
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-10 text-center font-semibold text-[#6E5B50]">
                  No ledger entries matched this filter.
                </td>
              </tr>
            ) : (
              filtered.map((ord) => (
                <tr key={ord.id} className="hover:bg-[#FFFAF7] transition">
                  <td className="px-5 py-4">
                    <Link
                      href={`/orders/${ord.id}`}
                      className="font-mono text-[13px] font-bold text-[#FF4D00] hover:underline"
                    >
                      {ord.id}
                    </Link>
                    <div className="text-[12px] text-[#6E5B50]">{ord.railLabel}</div>
                  </td>
                  <td className="px-5 py-4">
                    <div className="font-mono text-[14px] font-bold text-[#16100C]">
                      {ord.cryptoAmount} {ord.cryptoAsset}
                    </div>
                    <div className="font-mono text-[12px] text-[#FF4D00]">
                      {formatMoney(ord.fiatAmount, ord.fiatCurrency)} {ord.fiatCurrency}
                    </div>
                  </td>
                  <td className="px-5 py-4 text-[12.5px]">
                    <div className="text-[#16100C] font-semibold">
                      Seller: {ord.sellerName} ({formatShortAddress(ord.sellerAddress)})
                    </div>
                    <div className="text-[#6E5B50]">
                      Buyer:{" "}
                      {ord.buyerAddress
                        ? `${ord.buyerName} (${formatShortAddress(ord.buyerAddress)})`
                        : "Unassigned"}
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    {ord.status === "RELEASED" ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF1E8] px-3 py-1 text-[12px] font-bold text-[#FF4D00]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Released</span>
                      </span>
                    ) : ord.status === "LOCKED" ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FFFBEB] px-3 py-1 text-[12px] font-bold text-[#B45309]">
                        <Clock className="h-3.5 w-3.5" />
                        <span>Locked</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF5EF] px-3 py-1 text-[12px] font-bold text-[#5C4B41]">
                        <span>Open</span>
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-4 text-right">
                    {ord.settlement ? (
                      <button
                        type="button"
                        onClick={() => setInspected(ord)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8D1C3] bg-white px-3.5 py-2 text-[12.5px] font-bold text-[#16100C] hover:border-[#FF4D00] hover:text-[#FF4D00]"
                      >
                        <ShieldCheck className="h-4 w-4" />
                        <span>Inspect Receipt</span>
                      </button>
                    ) : (
                      <Link
                        href={`/orders/${ord.id}`}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#F0DFD4] px-3.5 py-2 text-[12.5px] font-bold text-[#5C4B41] hover:text-[#16100C]"
                      >
                        <span>Deal Room</span>
                      </Link>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Receipt Inspection Modal */}
      {inspected?.settlement && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#16100C]/65 p-4 backdrop-blur-xs"
          onClick={() => setInspected(null)}
        >
          <div
            className="w-full max-w-2xl rounded-[24px] border border-[#F0DFD4] bg-white p-6 space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#F3E4DA] pb-4">
              <div>
                <div className="text-[11.5px] font-extrabold uppercase tracking-wider text-[#FF4D00]">
                  Cryptographic Settlement Audit
                </div>
                <h2 className="font-display text-[22px] font-bold text-[#16100C]">
                  Order {inspected.id} · Receipt {inspected.settlement.receiptId}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setInspected(null)}
                aria-label="Close Modal"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#F0DFD4] text-[#5C4B41] hover:text-[#16100C]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-[#16100C] p-4 font-mono text-[11.5px] text-[#FFE8DB] space-y-2 break-all">
              <div>
                <span className="text-[#B8A295]">paymentNullifier: </span>
                <span className="text-[#FF8A4C]">
                  {inspected.settlement.paymentNullifier}
                </span>
              </div>
              <div>
                <span className="text-[#B8A295]">attestorAddress: </span>
                {inspected.settlement.attestorAddress}
              </div>
              <div>
                <span className="text-[#B8A295]">buyerAddress: </span>
                {inspected.settlement.buyerAddress}
              </div>
              <div>
                <span className="text-[#B8A295]">sellerAddress: </span>
                {inspected.settlement.sellerAddress}
              </div>
              <div>
                <span className="text-[#B8A295]">verifiedAmount: </span>
                {formatMoney(
                  inspected.settlement.verifiedFiatAmount,
                  inspected.settlement.fiatCurrency
                )}{" "}
                {inspected.settlement.fiatCurrency}
              </div>
              <div>
                <span className="text-[#B8A295]">conditionSummary: </span>
                {inspected.settlement.conditionSummary}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
