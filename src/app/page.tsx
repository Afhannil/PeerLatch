"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  Clock,
  Code2,
  Fingerprint,
  Landmark,
  Lock,
  Plus,
  RefreshCcw,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react";
import { AnimatedCorridor } from "@/components/AnimatedCorridor";
import { formatMoney, formatShortAddress } from "@/lib/clipboard";
import type { CryptoAsset, EscrowOrder, PaymentRail } from "@/lib/types";

interface DeskMetrics {
  totalOrders: number;
  openCount: number;
  lockedCount: number;
  releasedCount: number;
  totalVolumeFiat: number;
  settledVolumeFiat: number;
  uniqueNullifiers: number;
}

const CORRIDORS = [
  "Wise to USDC",
  "Revolut to ETH",
  "PayPal to USDT",
  "Binance Pay to USDC",
];

const ASSET_REF_PRICE: Record<CryptoAsset, number> = {
  USDC: 1,
  USDT: 1,
  ETH: 3250,
};

const FAQ_ITEMS = [
  {
    q: "How does PeerLatch release crypto without a human moderator or dispute desk?",
    a: "When a buyer sends fiat over Wise, Revolut, PayPal, or Binance Pay, they open the Primus Chrome extension on their payment receipt page. Primus generates a cryptographic zkTLS attestation proving the payment amount, completion status, and recipient hash directly from the payment server TLS session. PeerLatch checks the attestor ECDSA signature and unlocks the seller crypto automatically.",
  },
  {
    q: "Does PeerLatch ever see my banking login, cookies, or full account balance?",
    a: "Never. All TLS proof generation runs locally inside your browser through Primus proxytls. Only the specific verified receipt fields and a SHA256 hash of the recipient payment tag are attested. Your passwords, session cookies, and unrelated transactions remain completely private.",
  },
  {
    q: "What stops a dishonest buyer from reusing the same bank receipt on two orders?",
    a: "Every verified payment produces a deterministic keccak256 Payment Nullifier derived from the rail, transfer reference, verified amount, and recipient hash. Both the PeerLatch backend and EscrowLatchVault.sol store used nullifiers permanently and reject any duplicate replay attempt.",
  },
  {
    q: "What happens if a buyer locks an order but never sends the fiat payment?",
    a: "Every escrow lock carries a strict expiration window between 15 and 120 minutes. If the buyer fails to submit a valid zkTLS proof before the countdown ends, the lock expires cleanly and the order reopens automatically so the seller can trade with another buyer or withdraw their deposit.",
  },
  {
    q: "Can reviewers test the entire P2P escrow workflow without sending real money?",
    a: "Yes. Open any OPEN order in the Orderbook, lock it as a buyer, and use either Verify Live zkTLS with your Primus extension or click Simulate zkTLS Receipt Proof inside the Deal Room to inspect the full state machine, nullifier registration, audit ledger, and Base Sepolia calldata.",
  },
];

const RAIL_META: Array<{
  id: PaymentRail;
  name: string;
  eta: string;
  currencies: string;
  rule: string;
}> = [
  {
    id: "wise",
    name: "Wise Transfer",
    eta: "Under 2 Mins",
    currencies: "USD · EUR · GBP",
    rule: "Amount + Status + SHA256 Tag",
  },
  {
    id: "revolut",
    name: "Revolut Instant",
    eta: "Instant Rail",
    currencies: "EUR · USD · GBP",
    rule: "Settled Amount + Tag Hash",
  },
  {
    id: "paypal",
    name: "PayPal Capture",
    eta: "Under 3 Mins",
    currencies: "USD · EUR · GBP",
    rule: "Capture Total + Recipient Hash",
  },
  {
    id: "binancepay",
    name: "Binance Pay",
    eta: "Instant Rail",
    currencies: "USD · EUR",
    rule: "Order Amount + Verified ID",
  },
];

export default function HomePage() {
  const [orders, setOrders] = useState<EscrowOrder[]>([]);
  const [metrics, setMetrics] = useState<DeskMetrics | null>(null);
  const [railFilter, setRailFilter] = useState<string>("all");
  const [openFaq, setOpenFaq] = useState<number>(0);

  // Quick Quote Calculator State
  const [calcAsset, setCalcAsset] = useState<CryptoAsset>("USDC");
  const [calcRail, setCalcRail] = useState<PaymentRail>("wise");
  const [calcFiat, setCalcFiat] = useState<string>("1250");

  useEffect(() => {
    fetch("/api/orders")
      .then((r) => r.json())
      .then((d: { orders?: EscrowOrder[]; metrics?: DeskMetrics }) => {
        if (Array.isArray(d.orders)) setOrders(d.orders);
        if (d.metrics) setMetrics(d.metrics);
      })
      .catch(() => {});
  }, []);

  const calcNumeric = Math.max(0, Number(calcFiat) || 0);
  const estimatedCrypto =
    calcAsset === "ETH"
      ? (calcNumeric / ASSET_REF_PRICE.ETH).toFixed(4)
      : calcNumeric.toLocaleString("en-US", { maximumFractionDigits: 2 });

  const visibleOrders = useMemo(() => {
    const base =
      railFilter === "all"
        ? orders
        : orders.filter((o) => o.rail === railFilter);
    return base.slice(0, 5);
  }, [orders, railFilter]);

  return (
    <div>
      {/* 1. Asymmetric Institutional Settlement Desk Hero */}
      <section className="desk-grid border-b border-[#F0DFD4]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-16 sm:py-22">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-center">
            {/* Left Copy & Metrics */}
            <div className="lg:col-span-7 space-y-6">
              <div className="anim-up inline-flex items-center gap-2.5 rounded-full border border-[#FFD1B8] bg-white px-4 py-1.5 shadow-2xs">
                <span className="h-2.5 w-2.5 rounded-full bg-[#FF4D00] anim-pulse-dot" />
                <span className="text-[13px] font-bold text-[#16100C]">
                  Zero Middleman P2P Crypto Escrow Protocol
                </span>
              </div>

              <h1 className="anim-up-1 font-display text-[40px] sm:text-[54px] font-bold leading-[1.06] tracking-[-0.03em] text-[#16100C]">
                Settle Peer to Peer{" "}
                <span className="block mt-1.5 min-h-[1.2em]">
                  <AnimatedCorridor corridors={CORRIDORS} />
                </span>
              </h1>

              <p className="anim-up-2 max-w-2xl text-[17px] leading-[1.68] text-[#544339] font-medium">
                PeerLatch locks USDC, USDT, and ETH inside a verifiable escrow
                vault and releases funds automatically the moment your buyer
                proves off chain fiat settlement through Primus zkTLS. Zero
                screenshots, zero manual mediators, and cryptographic replay
                protection on every trade.
              </p>

              <div className="anim-up-2 flex flex-wrap items-center gap-3.5 pt-1">
                <Link
                  href="/market"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#FF4D00] px-6 py-3.5 text-[15px] font-bold text-white shadow-[0_10px_26px_rgba(255,77,0,0.32)] hover:bg-[#E04300] transition"
                >
                  <span>Browse Live Orderbook</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>

                <Link
                  href="/create"
                  className="inline-flex items-center gap-2 rounded-xl border border-[#16100C] bg-[#16100C] px-6 py-3.5 text-[15px] font-bold text-white hover:bg-[#291D16] transition"
                >
                  <Plus className="h-4 w-4 text-[#FF8A4C]" />
                  <span>Open Escrow Offer</span>
                </Link>

                <Link
                  href="/vault"
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-[14.5px] font-bold text-[#FF4D00] hover:text-[#E04300]"
                >
                  <span>Inspect Solidity Vault</span>
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
              </div>

              {/* Institutional KPI Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-5 border-t border-[#F0DFD4]">
                <div>
                  <div className="font-display text-[22px] sm:text-[25px] font-bold tabular-nums text-[#16100C]">
                    ${((metrics?.totalVolumeFiat ?? 13860)).toLocaleString("en-US")}
                  </div>
                  <div className="text-[12.5px] font-semibold text-[#6E5B50]">
                    Total Desk Volume
                  </div>
                </div>
                <div>
                  <div className="font-display text-[22px] sm:text-[25px] font-bold tabular-nums text-[#FF4D00]">
                    {metrics?.openCount ?? 3} Open
                  </div>
                  <div className="text-[12.5px] font-semibold text-[#6E5B50]">
                    Available Offers
                  </div>
                </div>
                <div>
                  <div className="font-display text-[22px] sm:text-[25px] font-bold tabular-nums text-[#D97706]">
                    {metrics?.lockedCount ?? 1} Locked
                  </div>
                  <div className="text-[12.5px] font-semibold text-[#6E5B50]">
                    In Progress Deals
                  </div>
                </div>
                <div>
                  <div className="font-display text-[22px] sm:text-[25px] font-bold tabular-nums text-[#16100C]">
                    {metrics?.uniqueNullifiers ?? 2} Proofs
                  </div>
                  <div className="text-[12.5px] font-semibold text-[#6E5B50]">
                    Settled Nullifiers
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Interactive Instant Escrow Desk Calculator */}
            <div className="lg:col-span-5">
              <div className="rounded-[26px] border border-[#3B281D] bg-[#16100C] p-6 sm:p-7 text-white shadow-[0_26px_64px_rgba(22,16,12,0.24)] space-y-5">
                <div className="flex items-center justify-between border-b border-white/10 pb-4">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#FF8A4C]">
                      Instant Desk Quote
                    </div>
                    <h2 className="font-display text-[20px] font-bold text-white mt-0.5">
                      P2P Settlement Estimator
                    </h2>
                  </div>
                  <span className="rounded-full bg-[#FF4D00]/25 border border-[#FF4D00]/40 px-3 py-1 font-mono text-[11.5px] font-bold text-[#FF8A4C]">
                    0% Fee
                  </span>
                </div>

                {/* Payment Rail Selector */}
                <div className="space-y-2">
                  <label className="block text-[12px] font-bold text-[#CBBAB0]">
                    Select Off Chain Payment Rail
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { id: "wise", label: "Wise" },
                        { id: "revolut", label: "Revolut" },
                        { id: "paypal", label: "PayPal" },
                        { id: "binancepay", label: "Binance Pay" },
                      ] as Array<{ id: PaymentRail; label: string }>
                    ).map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => setCalcRail(r.id)}
                        className={`rounded-xl px-3.5 py-2.5 text-[13px] font-bold border transition ${
                          calcRail === r.id
                            ? "bg-[#FF4D00] border-[#FF4D00] text-white"
                            : "bg-[#211711] border-[#422D21] text-[#E6D8CF] hover:border-[#FF8A4C]"
                        }`}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Fiat Amount + Asset Selector */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[12px] font-bold text-[#CBBAB0] mb-1.5">
                      Fiat Payment (USD)
                    </label>
                    <input
                      type="number"
                      min={10}
                      value={calcFiat}
                      onChange={(e) => setCalcFiat(e.target.value)}
                      className="w-full rounded-xl border border-[#422D21] bg-[#1A120D] px-3.5 py-2.5 font-mono text-[15px] font-bold text-white outline-none focus:border-[#FF4D00]"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-bold text-[#CBBAB0] mb-1.5">
                      Crypto Asset to Receive
                    </label>
                    <select
                      value={calcAsset}
                      onChange={(e) => setCalcAsset(e.target.value as CryptoAsset)}
                      className="w-full rounded-xl border border-[#422D21] bg-[#1A120D] px-3.5 py-2.5 font-mono text-[15px] font-bold text-white outline-none focus:border-[#FF4D00]"
                    >
                      <option value="USDC">USDC (Base)</option>
                      <option value="USDT">USDT (Base)</option>
                      <option value="ETH">ETH (Base)</option>
                    </select>
                  </div>
                </div>

                {/* Output Summary Box */}
                <div className="rounded-2xl border border-[#3B281D] bg-[#211711] p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[12.5px] font-semibold text-[#CBBAB0]">
                      Unlocked Escrow Amount
                    </span>
                    <span className="font-mono text-[20px] font-bold text-[#FF8A4C] tabular-nums">
                      {estimatedCrypto} {calcAsset}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[12px] text-[#C4B1A5] border-t border-white/10 pt-2">
                    <span>Verification Method</span>
                    <span className="font-mono text-white">Primus proxytls</span>
                  </div>
                  <div className="flex items-center justify-between text-[12px] text-[#C4B1A5]">
                    <span>Replay Defense</span>
                    <span className="font-mono text-[#FF8A4C]">Keccak256 Nullifier</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <Link
                    href={`/market?rail=${calcRail}&asset=${calcAsset}`}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#FF4D00] px-4 py-3 text-[13.5px] font-bold text-white hover:bg-[#FF641F] transition"
                  >
                    <span>Find Offers</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href={`/create?rail=${calcRail}&asset=${calcAsset}&fiat=${calcNumeric || 500}`}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#4D3527] bg-white/5 px-4 py-3 text-[13.5px] font-bold text-white hover:bg-white/10 transition"
                  >
                    <Plus className="h-4 w-4 text-[#FF8A4C]" />
                    <span>Sell {calcAsset}</span>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Supported Payment Rails Strip */}
      <section className="bg-white border-b border-[#F0DFD4]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-10">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
            <div>
              <div className="text-[12px] font-extrabold uppercase tracking-wider text-[#FF4D00]">
                Supported Settlement Corridors
              </div>
              <h2 className="font-display text-[24px] font-bold text-[#16100C] mt-0.5">
                Verify off chain receipts across leading payment rails
              </h2>
            </div>
            <Link
              href="/market"
              className="inline-flex items-center gap-1.5 text-[14px] font-bold text-[#FF4D00] hover:underline"
            >
              <span>Filter Full Orderbook</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {RAIL_META.map((rail) => (
              <Link
                key={rail.id}
                href={`/market?rail=${rail.id}`}
                className="group rounded-2xl border border-[#F0DFD4] bg-[#FFF8F4] p-5 transition hover:border-[#FF4D00] hover:bg-white hover:shadow-sm space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFF1E8] text-[#FF4D00]">
                    <Landmark className="h-4.5 w-4.5" />
                  </span>
                  <span className="rounded-full bg-white border border-[#F0DFD4] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#5C4B41]">
                    {rail.eta}
                  </span>
                </div>
                <div className="font-display text-[17px] font-bold text-[#16100C] group-hover:text-[#FF4D00] transition">
                  {rail.name}
                </div>
                <div className="text-[12.5px] font-semibold text-[#6E5B50]">
                  {rail.currencies}
                </div>
                <div className="pt-2 border-t border-[#F3E4DA] font-mono text-[11px] text-[#FF4D00]">
                  {rail.rule}
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Live P2P Orderbook Preview */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 py-16">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <div className="text-[12.5px] font-extrabold uppercase tracking-wider text-[#FF4D00]">
              Live Liquidity Desk
            </div>
            <h2 className="font-display text-[32px] sm:text-[38px] font-bold tracking-tight text-[#16100C]">
              Active Escrow Offers
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: "all", label: "All Rails" },
              { id: "wise", label: "Wise" },
              { id: "revolut", label: "Revolut" },
              { id: "paypal", label: "PayPal" },
              { id: "binancepay", label: "Binance Pay" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setRailFilter(tab.id)}
                className={`rounded-xl px-3.5 py-2 text-[13px] font-bold transition ${
                  railFilter === tab.id
                    ? "bg-[#16100C] text-white"
                    : "bg-white border border-[#F0DFD4] text-[#5C4B41] hover:border-[#16100C]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-7 overflow-x-auto rounded-[24px] border border-[#F0DFD4] bg-white shadow-2xs">
          <table className="w-full min-w-[780px] text-left text-[14px]">
            <thead>
              <tr className="border-b border-[#F0DFD4] bg-[#FFF6F0] text-[11.5px] font-extrabold uppercase tracking-wider text-[#6E5B50]">
                <th className="px-5 py-4">Order & Seller</th>
                <th className="px-5 py-4">Locked Crypto</th>
                <th className="px-5 py-4">Fiat Payment Due</th>
                <th className="px-5 py-4">Payment Rail</th>
                <th className="px-5 py-4">Status</th>
                <th className="px-5 py-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3E4DA]">
              {visibleOrders.map((ord) => (
                <tr key={ord.id} className="hover:bg-[#FFFAF7] transition">
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[12px] font-bold text-[#FF4D00] bg-[#FFF1E8] px-2 py-0.5 rounded-md">
                        {ord.id}
                      </span>
                      <span className="font-bold text-[#16100C]">
                        {ord.sellerName}
                      </span>
                    </div>
                    <div className="mt-0.5 font-mono text-[11.5px] text-[#6E5B50]">
                      {formatShortAddress(ord.sellerAddress)}
                    </div>
                  </td>
                  <td className="px-5 py-4 font-mono text-[15px] font-bold text-[#16100C] tabular-nums">
                    {ord.cryptoAmount.toLocaleString("en-US")} {ord.cryptoAsset}
                  </td>
                  <td className="px-5 py-4">
                    <div className="font-mono text-[14.5px] font-bold text-[#16100C] tabular-nums">
                      {formatMoney(ord.fiatAmount, ord.fiatCurrency)} {ord.fiatCurrency}
                    </div>
                    <div className="text-[11.5px] text-[#6E5B50]">
                      Rate: {ord.unitRate} {ord.fiatCurrency} per {ord.cryptoAsset}
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#F0DFD4] bg-[#FFF5EF] px-3 py-1 text-[12.5px] font-bold text-[#16100C]">
                      <Landmark className="h-3.5 w-3.5 text-[#FF4D00]" />
                      <span>{ord.railLabel}</span>
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    {ord.status === "OPEN" ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF1E8] border border-[#FFD1B8] px-3 py-1 text-[12px] font-bold text-[#FF4D00]">
                        <span className="h-2 w-2 rounded-full bg-[#FF4D00]" />
                        <span>Open Offer</span>
                      </span>
                    ) : ord.status === "LOCKED" ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFFBEB] border border-[#FDE68A] px-3 py-1 text-[12px] font-bold text-[#B45309]">
                        <Clock className="h-3.5 w-3.5" />
                        <span>Buyer Locked</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F1F5F9] border border-[#CBD5E1] px-3 py-1 text-[12px] font-bold text-[#334155]">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#FF4D00]" />
                        <span>Settled</span>
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-4 text-right">
                    <Link
                      href={`/orders/${ord.id}`}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-[13px] font-bold transition ${
                        ord.status === "OPEN"
                          ? "bg-[#FF4D00] text-white hover:bg-[#E04300]"
                          : "border border-[#E8D1C3] bg-white text-[#16100C] hover:border-[#16100C]"
                      }`}
                    >
                      <span>
                        {ord.status === "OPEN"
                          ? "Lock Offer"
                          : ord.status === "LOCKED"
                          ? "Open Deal Room"
                          : "Inspect Proof"}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-5 flex justify-end">
          <Link
            href="/market"
            className="inline-flex items-center gap-1.5 text-[14.5px] font-bold text-[#FF4D00] hover:underline"
          >
            <span>View All {orders.length} Escrow Orders</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* 4. Four Stage Visual Settlement Lifecycle */}
      <section className="border-y border-[#F0DFD4] bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-18">
          <div className="max-w-2xl space-y-2">
            <div className="text-[12.5px] font-extrabold uppercase tracking-wider text-[#FF4D00]">
              How PeerLatch Works
            </div>
            <h2 className="font-display text-[32px] sm:text-[38px] font-bold tracking-tight text-[#16100C]">
              Four deterministic steps from fiat receipt to crypto release
            </h2>
            <p className="text-[15.5px] text-[#5C4B41]">
              No ticket queues, no frozen escrow accounts, and no sharing
              sensitive banking passwords. Cryptography enforces every trade.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
            {[
              {
                step: "01",
                icon: Wallet,
                title: "Seller Funds Vault",
                desc: "Seller deposits USDC, USDT, or ETH with their target fiat price and a SHA256 hashed payment tag so their real email stays private.",
              },
              {
                step: "02",
                icon: Lock,
                title: "Buyer Locks Rate",
                desc: "Buyer reserves the offer for 15 to 60 minutes. Nobody else can claim that liquidity while the buyer sends the fiat transfer.",
              },
              {
                step: "03",
                icon: ShieldCheck,
                title: "Prove Receipt via zkTLS",
                desc: "Buyer opens their completed Wise, Revolut, PayPal, or Binance Pay receipt and runs Primus zkTLS to prove exact payment locally.",
              },
              {
                step: "04",
                icon: Sparkles,
                title: "Instant Vault Payout",
                desc: "PeerLatch verifies the Primus ECDSA signature, burns the payment nullifier to block replay, and unlocks crypto straight to the buyer.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="rounded-[22px] border border-[#F0DFD4] bg-[#FFF8F4] p-6 space-y-3.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#16100C] text-[#FF8A4C]">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="font-mono text-[13px] font-bold text-[#FF4D00] bg-[#FFF1E8] px-2.5 py-1 rounded-lg">
                      Step {item.step}
                    </span>
                  </div>
                  <h3 className="font-display text-[19px] font-bold text-[#16100C]">
                    {item.title}
                  </h3>
                  <p className="text-[14px] leading-relaxed text-[#5C4B41]">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. Deep Cryptographic Security Pillars */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 py-18">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-5 space-y-4">
            <div className="text-[12.5px] font-extrabold uppercase tracking-wider text-[#FF4D00]">
              Protocol Security Model
            </div>
            <h2 className="font-display text-[32px] sm:text-[38px] font-bold tracking-tight text-[#16100C]">
              Engineered against forged receipts, double claims, and stalled locks
            </h2>
            <p className="text-[15.5px] leading-relaxed text-[#5C4B41]">
              Every settlement check runs both on our Node verification API and
              inside EscrowLatchVault.sol so counterparties never rely on trust
              or manual chat moderation.
            </p>
            <Link
              href="/ledger"
              className="inline-flex items-center gap-2 rounded-xl border border-[#16100C] bg-white px-5 py-3 text-[14px] font-bold text-[#16100C] hover:bg-[#16100C] hover:text-white transition"
            >
              <span>Explore Live Nullifier Ledger</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              {
                icon: Fingerprint,
                title: "Keccak256 Nullifier Shield",
                body: "Every verified fiat transfer generates a unique payment nullifier recorded permanently so no receipt can ever unlock two escrow orders.",
              },
              {
                icon: Lock,
                title: "Private Recipient Tag Hashing",
                body: "Seller Wise, Revolut, or PayPal handles are stored as masked tags plus keccak256 hashes, preventing public scraping of banking details.",
              },
              {
                icon: RefreshCcw,
                title: "Automated Lock Expiry",
                body: "If a buyer abandons a locked trade, the countdown expires cleanly and reopens the order or returns funds to the seller with zero support tickets.",
              },
              {
                icon: Code2,
                title: "Base IPrimusZKTLS Vault",
                body: "Our Solidity vault calls Primus on chain verifiers on Base Sepolia and Base Mainnet with strict 15 minute attestation freshness checks.",
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.title}
                  className="rounded-[22px] border border-[#F0DFD4] bg-white p-6 space-y-3 shadow-2xs"
                >
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF1E8] text-[#FF4D00]">
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="font-display text-[18px] font-bold text-[#16100C]">
                    {card.title}
                  </h3>
                  <p className="text-[13.5px] leading-relaxed text-[#5C4B41]">
                    {card.body}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. Detailed Protocol FAQ Accordion */}
      <section className="border-t border-[#F0DFD4] bg-white">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 py-18 space-y-8">
          <div className="text-center space-y-2">
            <div className="text-[12.5px] font-extrabold uppercase tracking-wider text-[#FF4D00]">
              Protocol Walkthrough
            </div>
            <h2 className="font-display text-[30px] sm:text-[36px] font-bold tracking-tight text-[#16100C]">
              Frequently Asked Questions
            </h2>
          </div>

          <div className="space-y-3">
            {FAQ_ITEMS.map((item, idx) => {
              const opened = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="rounded-2xl border border-[#F0DFD4] bg-[#FFF8F4] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(opened ? -1 : idx)}
                    className="w-full flex items-center justify-between gap-4 px-6 py-4.5 text-left font-display text-[16px] font-bold text-[#16100C] hover:text-[#FF4D00] transition"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-5 w-5 shrink-0 text-[#FF4D00] transition-transform duration-200 ${
                        opened ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {opened && (
                    <div className="px-6 pb-5 pt-1 text-[14.5px] leading-relaxed text-[#5C4B41] border-t border-[#F3E4DA]">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 7. Bottom Launch CTA Banner */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 py-16">
        <div className="rounded-[28px] bg-[#16100C] border border-[#3B281D] p-8 sm:p-12 text-white flex flex-col lg:flex-row lg:items-center justify-between gap-8 shadow-[0_22px_58px_rgba(22,16,12,0.22)]">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#FF4D00]/25 border border-[#FF4D00]/35 px-3.5 py-1 text-[12px] font-bold text-[#FF8A4C]">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Ready to Settle Trustlessly</span>
            </div>
            <h2 className="font-display text-[28px] sm:text-[36px] font-bold tracking-tight">
              Lock an offer in the Deal Room or inspect EscrowLatchVault.sol
            </h2>
            <p className="text-[15px] text-[#CBBAB0]">
              Walk through the entire buyer and seller settlement flow right now
              with live calldata generation for Base Sepolia and Base Mainnet.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row lg:flex-col gap-3 shrink-0">
            <Link
              href="/orders/PL1004"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF4D00] px-6 py-3.5 text-[15px] font-bold text-white hover:bg-[#FF641F] transition"
            >
              <span>Test Live Deal Room</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/vault"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#4D3527] bg-white/5 px-6 py-3.5 text-[15px] font-bold text-white hover:bg-white/10 transition"
            >
              <Code2 className="h-4 w-4 text-[#FF8A4C]" />
              <span>Open Smart Vault Studio</span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
