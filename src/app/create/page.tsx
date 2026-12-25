"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  Loader2,
  Lock,
  ShieldCheck,
} from "lucide-react";
import { RailLogo, TokenLogo } from "@/components/BrandMarks";
import { useDeskSession } from "@/components/DeskSessionProvider";
import { formatMoney } from "@/lib/clipboard";
import type { CryptoAsset, FiatCurrency, PaymentRail } from "@/lib/types";

const DEFAULT_SELLER = "0x5E20a184C9b3d10248F6109a3c4B728E1094c312";

function CreateEscrowInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { session } = useDeskSession();

  const [sellerName, setSellerName] = useState(session?.displayName || "Nordic Liquidity Desk");
  const [sellerAddress, setSellerAddress] = useState(session?.address || DEFAULT_SELLER);
  const [cryptoAsset, setCryptoAsset] = useState<CryptoAsset>(
    (searchParams.get("asset") as CryptoAsset) || "USDC"
  );
  const [cryptoAmount, setCryptoAmount] = useState(searchParams.get("fiat") || "1000");
  const [fiatCurrency, setFiatCurrency] = useState<FiatCurrency>("USD");
  const [fiatAmount, setFiatAmount] = useState(searchParams.get("fiat") || "1000");
  const [rail, setRail] = useState<PaymentRail>(
    (searchParams.get("rail") as PaymentRail) || "wise"
  );
  const [rawPayTag, setRawPayTag] = useState("settlement.desk@wise.example");
  const [lockDurationMinutes, setLockDurationMinutes] = useState(30);
  const [templateId, setTemplateId] = useState("");
  const [note, setNote] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const numCrypto = Math.max(0.0001, Number(cryptoAmount) || 0);
  const numFiat = Math.max(0, Number(fiatAmount) || 0);
  const impliedRate = numCrypto > 0 ? (numFiat / numCrypto).toFixed(2) : "0.00";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sellerAddress,
          sellerName,
          cryptoAsset,
          cryptoAmount: Number(cryptoAmount),
          fiatCurrency,
          fiatAmount: Number(fiatAmount),
          rail,
          rawPayTag,
          lockDurationMinutes,
          templateId,
          note,
        }),
      });
      const data = (await res.json()) as { order?: { id: string }; error?: string };
      if (!res.ok || !data.order) {
        throw new Error(data.error || "Could not create escrow order.");
      }
      router.push(`/orders/${data.order.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to publish order.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-12 space-y-8">
      <div className="space-y-1.5">
        <div className="text-[12.5px] font-extrabold uppercase tracking-wider text-[#FF4D00]">
          Seller Liquidity Studio
        </div>
        <h1 className="font-display text-[32px] sm:text-[38px] font-bold tracking-tight text-[#0F172A]">
          Open a Trustless Escrow Offer
        </h1>
        <p className="max-w-2xl text-[15px] text-[#475569]">
          Configure your crypto deposit, fiat rail, and recipient tag. Your tag
          is hashed via keccak256 so only verified payments to your account can
          release escrow funds.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        <form onSubmit={handleSubmit} className="lg:col-span-7 space-y-5">
          {error && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-[13.5px] font-semibold text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Seller Identity */}
          <div className="rounded-[22px] border border-[#E2E8F0] bg-white p-6 space-y-4 shadow-2xs">
            <h2 className="font-display text-[17px] font-bold text-[#0F172A]">
              1. Seller Wallet & Desk Identity
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12.5px] font-bold text-[#0F172A] mb-1.5">
                  Desk Display Name
                </label>
                <input
                  type="text"
                  required
                  value={sellerName}
                  onChange={(e) => setSellerName(e.target.value)}
                  className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-[14px] font-semibold outline-none focus:border-[#0F172A] focus:bg-white"
                />
              </div>
              <div>
                <label className="block text-[12.5px] font-bold text-[#0F172A] mb-1.5">
                  Seller EVM Address
                </label>
                <input
                  type="text"
                  required
                  value={sellerAddress}
                  onChange={(e) => setSellerAddress(e.target.value)}
                  className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 font-mono text-[12.5px] outline-none focus:border-[#0F172A] focus:bg-white"
                />
              </div>
            </div>
          </div>

          {/* Escrow Economics */}
          <div className="rounded-[22px] border border-[#E2E8F0] bg-white p-6 space-y-4 shadow-2xs">
            <h2 className="font-display text-[17px] font-bold text-[#0F172A]">
              2. Crypto Deposit & Fiat Terms
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12.5px] font-bold text-[#0F172A] mb-1.5">
                  Crypto Asset
                </label>
                <div className="flex items-center gap-2 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2.5">
                  <TokenLogo asset={cryptoAsset} size={18} />
                  <select
                    value={cryptoAsset}
                    onChange={(e) => setCryptoAsset(e.target.value as CryptoAsset)}
                    className="w-full bg-transparent text-[14px] font-bold text-[#0F172A] outline-none"
                  >
                    <option value="USDC">USDC</option>
                    <option value="USDT">USDT</option>
                    <option value="ETH">ETH</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-[12.5px] font-bold text-[#0F172A] mb-1.5">
                  Crypto Amount Locked
                </label>
                <input
                  type="number"
                  step="any"
                  min={0.01}
                  required
                  value={cryptoAmount}
                  onChange={(e) => setCryptoAmount(e.target.value)}
                  className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 font-mono text-[14px] font-bold outline-none focus:border-[#0F172A] focus:bg-white"
                />
              </div>
              <div>
                <label className="block text-[12.5px] font-bold text-[#0F172A] mb-1.5">
                  Fiat Currency
                </label>
                <select
                  value={fiatCurrency}
                  onChange={(e) => setFiatCurrency(e.target.value as FiatCurrency)}
                  className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-[14px] font-bold text-[#0F172A] outline-none focus:border-[#0F172A]"
                >
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="GBP">GBP (£)</option>
                </select>
              </div>
              <div>
                <label className="block text-[12.5px] font-bold text-[#0F172A] mb-1.5">
                  Fiat Amount Required
                </label>
                <input
                  type="number"
                  step="any"
                  min={10}
                  required
                  value={fiatAmount}
                  onChange={(e) => setFiatAmount(e.target.value)}
                  className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 font-mono text-[14px] font-bold outline-none focus:border-[#0F172A] focus:bg-white"
                />
              </div>
            </div>
          </div>

          {/* Payment Rail & Privacy Hash */}
          <div className="rounded-[22px] border border-[#E2E8F0] bg-white p-6 space-y-4 shadow-2xs">
            <h2 className="font-display text-[17px] font-bold text-[#0F172A]">
              3. Off Chain Rail & Primus Proof Settings
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12.5px] font-bold text-[#0F172A] mb-1.5">
                  Payment Rail
                </label>
                <div className="flex items-center gap-2 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2.5">
                  <RailLogo rail={rail} size={18} />
                  <select
                    value={rail}
                    onChange={(e) => setRail(e.target.value as PaymentRail)}
                    className="w-full bg-transparent text-[14px] font-bold text-[#0F172A] outline-none"
                  >
                    <option value="wise">Wise</option>
                    <option value="revolut">Revolut</option>
                    <option value="paypal">PayPal</option>
                    <option value="binancepay">Binance Pay</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-[12.5px] font-bold text-[#0F172A] mb-1.5">
                  Buyer Lock Expiry Window
                </label>
                <select
                  value={lockDurationMinutes}
                  onChange={(e) => setLockDurationMinutes(Number(e.target.value))}
                  className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-[14px] font-bold text-[#0F172A] outline-none focus:border-[#0F172A]"
                >
                  <option value={15}>15 Minutes</option>
                  <option value={30}>30 Minutes</option>
                  <option value={45}>45 Minutes</option>
                  <option value={60}>60 Minutes</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[12.5px] font-bold text-[#0F172A] mb-1.5">
                Your Payment Handle or Email (Stored Privately as Hash)
              </label>
              <input
                type="text"
                required
                value={rawPayTag}
                onChange={(e) => setRawPayTag(e.target.value)}
                placeholder="name@wise.com or @revtag"
                className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 font-mono text-[13px] outline-none focus:border-[#0F172A] focus:bg-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12.5px] font-bold text-[#0F172A] mb-1.5">
                  Optional Primus Template UUID
                </label>
                <input
                  type="text"
                  value={templateId}
                  onChange={(e) => setTemplateId(e.target.value)}
                  placeholder="Optional Primus Marketplace UUID"
                  className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 font-mono text-[12px] outline-none focus:border-[#0F172A] focus:bg-white"
                />
              </div>
              <div>
                <label className="block text-[12.5px] font-bold text-[#0F172A] mb-1.5">
                  Buyer Instructions Note
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Instant release upon Primus receipt proof"
                  className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-[13.5px] outline-none focus:border-[#0F172A] focus:bg-white"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#FF4D00] px-6 py-4 text-[15.5px] font-bold text-white shadow-[0_12px_26px_rgba(255,77,0,0.28)] hover:bg-[#E04300] transition disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <Lock className="h-5 w-5" />
            )}
            <span>Publish Funded Escrow Offer</span>
          </button>
        </form>

        {/* Live Escrow Offer Preview Panel */}
        <div className="lg:col-span-5">
          <div className="sticky top-28 rounded-[24px] border border-[#1E293B] bg-[#0B1220] p-6 sm:p-7 text-white space-y-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#FF8A4C]">
                  Live Vault Preview
                </div>
                <h3 className="font-display text-[20px] font-bold mt-0.5">
                  Escrow Order Terms
                </h3>
              </div>
              <span className="rounded-full bg-[#10B981]/20 border border-[#10B981]/40 px-3 py-1 font-mono text-[11.5px] font-bold text-[#6EE7B7]">
                OPEN
              </span>
            </div>

            <div className="rounded-2xl border border-[#1E293B] bg-[#111A2E] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[13px] text-[#94A3B8]">Crypto Locked</span>
                <span className="inline-flex items-center gap-2 font-mono text-[18px] font-bold text-white tabular-nums">
                  <TokenLogo asset={cryptoAsset} size={20} />
                  <span>
                    {cryptoAmount || "0"} {cryptoAsset}
                  </span>
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[13px] text-[#94A3B8]">Fiat Settlement</span>
                <span className="font-mono text-[18px] font-bold text-[#FF8A4C] tabular-nums">
                  {formatMoney(numFiat, fiatCurrency)} {fiatCurrency}
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-white/10 pt-2.5 text-[12.5px] text-[#94A3B8]">
                <span>Payment Rail</span>
                <span className="inline-flex items-center gap-1.5 font-bold text-white">
                  <RailLogo rail={rail} size={15} surface="dark" />
                  <span className="capitalize">{rail === "binancepay" ? "Binance Pay" : rail}</span>
                </span>
              </div>
              <div className="flex items-center justify-between text-[12.5px] text-[#94A3B8]">
                <span>Implied Unit Rate</span>
                <span className="font-mono text-white">
                  {impliedRate} {fiatCurrency} / {cryptoAsset}
                </span>
              </div>
              <div className="flex items-center justify-between text-[12.5px] text-[#94A3B8]">
                <span>Lock Window</span>
                <span className="font-mono text-white">{lockDurationMinutes} Minutes</span>
              </div>
            </div>

            <div className="rounded-2xl border border-[#1E293B] bg-[#111A2E]/60 p-4 space-y-2 text-[12.5px] text-[#CBD5E1]">
              <div className="inline-flex items-center gap-1.5 font-bold text-[#FF8A4C]">
                <ShieldCheck className="h-4 w-4" />
                <span>Automated Privacy Protection</span>
              </div>
              <p className="leading-relaxed text-[#94A3B8]">
                Your raw payment handle is masked on the public orderbook and
                stored as a deterministic keccak256 hash. Buyers prove payment
                matching that hash without revealing your personal details.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CreateEscrowPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-20 text-center font-semibold text-[#64748B]">
          Loading Seller Studio...
        </div>
      }
    >
      <CreateEscrowInner />
    </Suspense>
  );
}
