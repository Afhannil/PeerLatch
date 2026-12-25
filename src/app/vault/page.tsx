"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Check,
  Code2,
  Copy,
  Cpu,
  ExternalLink,
  ShieldCheck,
} from "lucide-react";
import { BaseLogo } from "@/components/BrandMarks";
import {
  BASE_NETWORKS,
  VAULT_SOLIDITY_SOURCE,
  encodeCreateOrderCalldata,
  encodeLockOrderCalldata,
  encodeReleaseWithProofCalldata,
} from "@/lib/onchain";
import { buildSampleReceiptAttestation } from "@/lib/sampleReceipt";
import { copyToClipboard } from "@/lib/clipboard";
import type { EscrowOrder } from "@/lib/types";

const FALLBACK_ORDER: EscrowOrder = {
  id: "PL1004",
  numericId: 1004,
  sellerAddress: "0x41D8e20A9c71F30482a9E71bc4091d83C20b6119",
  sellerName: "Cedar Liquidity",
  buyerAddress: "0x71C7656EC7ab88b098defB751B7401B5f6d8976F",
  buyerName: "Desk Reviewer",
  cryptoAsset: "USDC",
  cryptoAmount: 2500,
  fiatCurrency: "USD",
  fiatAmount: 2500,
  unitRate: 1,
  rail: "binancepay",
  railLabel: "Binance Pay",
  maskedPayTag: "ced***21",
  recipientTagHash:
    "0x4b8f19c2e8a04d3c6a5e1f2b9d8c4a0e3f1b6d2a8c901234567890abcdef1234",
  templateId: "369e1db8-47c9-4dc6-85b5-037cd02d3383",
  fieldKey: "orderAmount",
  conditionDisplay: "Binance Pay >= $2,500 USD",
  lockDurationMinutes: 30,
  lockExpiresAt: null,
  status: "LOCKED",
  createdAt: 1766500000000,
  updatedAt: 1766500000000,
  note: "",
  timeline: [],
  settlement: null,
};

function VaultInner() {
  const searchParams = useSearchParams();
  const initialId = searchParams.get("order") || "PL1004";

  const [orders, setOrders] = useState<EscrowOrder[]>([]);
  const [selectedId, setSelectedId] = useState(initialId);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/orders")
      .then((r) => r.json())
      .then((d: { orders?: EscrowOrder[] }) => {
        if (Array.isArray(d.orders) && d.orders.length > 0) {
          setOrders(d.orders);
        }
      })
      .catch(() => {});
  }, []);

  const activeOrder = useMemo(() => {
    return (
      orders.find((o) => o.id.toUpperCase() === selectedId.toUpperCase()) ||
      orders[0] ||
      FALLBACK_ORDER
    );
  }, [orders, selectedId]);

  const createCalldata = useMemo(() => {
    try {
      return encodeCreateOrderCalldata({
        tokenAddress: BASE_NETWORKS.baseSepolia.usdcAddress,
        cryptoAsset: activeOrder.cryptoAsset,
        cryptoAmount: activeOrder.cryptoAmount,
        fiatAmount: activeOrder.fiatAmount,
        rail: activeOrder.rail,
        recipientTagHash: activeOrder.recipientTagHash,
        lockDurationMinutes: activeOrder.lockDurationMinutes,
      });
    } catch {
      return "0x";
    }
  }, [activeOrder]);

  const lockCalldata = useMemo(() => {
    try {
      return encodeLockOrderCalldata(activeOrder.numericId);
    } catch {
      return "0x";
    }
  }, [activeOrder]);

  const releaseCalldata = useMemo(() => {
    try {
      const buyer =
        activeOrder.buyerAddress || "0x71C7656EC7ab88b098defB751B7401B5f6d8976F";
      const att = buildSampleReceiptAttestation({
        buyerAddress: buyer,
        order: activeOrder,
        paymentRef: "TX1004DEMO88",
        timestamp: 1766500000000,
      });
      const nullifier =
        activeOrder.settlement?.paymentNullifier ||
        "0x88e9a2c4f6d104b3c6a5e1f2b9d8c4a0e3f1b6d2a8c901234567890abcdef567";
      return encodeReleaseWithProofCalldata({
        numericOrderId: activeOrder.numericId,
        paymentNullifier: nullifier,
        attestation: att,
      });
    } catch {
      return "0x";
    }
  }, [activeOrder]);

  const doCopy = async (text: string, key: string) => {
    const ok = await copyToClipboard(text);
    if (!ok) return;
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-12 space-y-8">
      <div className="space-y-1.5">
        <div className="text-[12.5px] font-extrabold uppercase tracking-wider text-[#FF4D00]">
          On Chain Settlement Architecture
        </div>
        <h1 className="font-display text-[32px] sm:text-[38px] font-bold tracking-tight text-[#0F172A]">
          EscrowLatchVault Solidity Studio
        </h1>
        <p className="max-w-2xl text-[15px] text-[#475569]">
          Non custodial ERC20 escrow vault invoking Primus IPrimusZKTLS on Base
          Sepolia and Base Mainnet with dual nullifier replay blocking and live
          ethers v6 ABI calldata encoding.
        </p>
      </div>

      {/* Primus Deployed Verifier Contracts with Official Base Network Mark */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[BASE_NETWORKS.baseSepolia, BASE_NETWORKS.baseMainnet].map((net) => (
          <div
            key={net.chainId}
            className="rounded-2xl border border-[#E2E8F0] bg-white p-5 flex items-center justify-between gap-4 shadow-2xs"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2.5">
                <BaseLogo size={22} />
                <span className="font-display text-[16px] font-bold text-[#0F172A]">
                  {net.name}
                </span>
                <span className="rounded-full bg-[#F1F5F9] border border-[#E2E8F0] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#0F4C5C]">
                  Chain {net.chainId}
                </span>
              </div>
              <div className="mt-1.5 truncate font-mono text-[12px] text-[#64748B]">
                {net.primusVerifierAddress}
              </div>
            </div>
            <a
              href={`${net.explorerBase}/address/${net.primusVerifierAddress}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2 text-[12.5px] font-bold text-[#0F172A] hover:border-[#0F172A]"
            >
              <span>BaseScan</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        ))}
      </div>

      {/* Triple ethers v6 Calldata Encoders */}
      <div className="rounded-[24px] border border-[#E2E8F0] bg-white p-6 space-y-5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2">
            <Cpu className="h-5 w-5 text-[#0F4C5C]" />
            <h2 className="font-display text-[19px] font-bold text-[#0F172A]">
              Triple Live ethers v6 Calldata Encoders
            </h2>
          </div>

          <div className="flex items-center gap-2.5">
            {orders.length > 0 && (
              <select
                value={activeOrder.id}
                onChange={(e) => setSelectedId(e.target.value)}
                className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 text-[13px] font-bold text-[#0F172A] outline-none focus:border-[#0F172A]"
              >
                {orders.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.id} · {o.cryptoAmount} {o.cryptoAsset} ({o.railLabel})
                  </option>
                ))}
              </select>
            )}
            <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] px-3 py-1 text-[12px] font-bold text-[#047857]">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>ABI Verified</span>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {[
            {
              key: "create",
              label: `1. createEscrowOrder (${activeOrder.cryptoAmount} ${activeOrder.cryptoAsset})`,
              hex: createCalldata,
              tone: "text-[#FF8A4C]",
            },
            {
              key: "lock",
              label: `2. lockEscrowOrder (#${activeOrder.numericId})`,
              hex: lockCalldata,
              tone: "text-[#FDE68A]",
            },
            {
              key: "release",
              label: "3. releaseWithProof (IPrimusZKTLS)",
              hex: releaseCalldata,
              tone: "text-[#7DD3FC]",
            },
          ].map((block) => (
            <div
              key={block.key}
              className="rounded-2xl bg-[#0B1220] border border-[#1E293B] p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-bold text-white truncate">
                  {block.label}
                </span>
                <button
                  type="button"
                  onClick={() => doCopy(block.hex, block.key)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#FF4D00]"
                >
                  {copiedKey === block.key ? (
                    <>
                      <Check className="h-3 w-3 text-[#FF8A4C]" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      <span>Hex</span>
                    </>
                  )}
                </button>
              </div>
              <div
                className={`max-h-32 overflow-y-auto break-all font-mono text-[10.5px] leading-relaxed ${block.tone}`}
              >
                {block.hex}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Solidity Source */}
      <div className="overflow-hidden rounded-[24px] border border-[#E2E8F0] bg-white shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4">
          <div className="inline-flex items-center gap-2">
            <Code2 className="h-4.5 w-4.5 text-[#0F4C5C]" />
            <span className="font-mono text-[13.5px] font-bold text-[#0F172A]">
              contracts/EscrowLatchVault.sol
            </span>
          </div>
          <button
            type="button"
            onClick={() => doCopy(VAULT_SOLIDITY_SOURCE, "sol")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-1.5 text-[12.5px] font-bold text-[#0F172A] hover:border-[#0F172A]"
          >
            {copiedKey === "sol" ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#059669]" />
                <span>Copied Solidity</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Copy Contract</span>
              </>
            )}
          </button>
        </div>
        <pre className="overflow-x-auto bg-[#0B1220] p-6 font-mono text-[12px] leading-relaxed text-[#E2E8F0]">
          {VAULT_SOLIDITY_SOURCE}
        </pre>
      </div>
    </div>
  );
}

export default function VaultPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-20 text-center font-semibold text-[#64748B]">
          Loading Smart Vault Studio...
        </div>
      }
    >
      <VaultInner />
    </Suspense>
  );
}
