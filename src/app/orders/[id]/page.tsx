"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Code2,
  Copy,
  Cpu,
  Fingerprint,
  Landmark,
  Loader2,
  Lock,
  RefreshCcw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import type { EscrowOrder, PrimusAttestation } from "@/lib/types";
import { buildSampleReceiptAttestation } from "@/lib/sampleReceipt";
import { copyToClipboard, formatMoney, formatShortAddress } from "@/lib/clipboard";
import { useDeskSession } from "@/components/DeskSessionProvider";

interface PrimusStatus {
  configured: boolean;
  appId: string | null;
}

const DEFAULT_BUYER = "0x71C7656EC7ab88b098defB751B7401B5f6d8976F";

export default function EscrowDealRoomPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { session } = useDeskSession();

  const [order, setOrder] = useState<EscrowOrder | null>(null);
  const [status, setStatus] = useState<PrimusStatus | null>(null);
  const [extensionReady, setExtensionReady] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);

  const [buyerWallet, setBuyerWallet] = useState("");
  const [buyerName, setBuyerName] = useState("");
  const [templateOverride, setTemplateOverride] = useState("");
  const [simPaymentRef, setSimPaymentRef] = useState("");

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [remainingText, setRemainingText] = useState<string>("");

  const activeBuyerWallet =
    order?.buyerAddress || buyerWallet.trim() || session?.address || DEFAULT_BUYER;
  const activeBuyerName =
    buyerName.trim() || session?.displayName || "Desk Buyer";

  useEffect(() => {
    const checkExt = () => {
      const win = window as unknown as { primus?: unknown };
      setExtensionReady(Boolean(win.primus));
    };
    checkExt();
    const t = window.setTimeout(checkExt, 700);

    Promise.all([
      fetch(`/api/orders/${encodeURIComponent(id)}`).then((r) => r.json()),
      fetch("/api/primus/status").then((r) => r.json()),
    ])
      .then(([ordData, statData]) => {
        if (ordData?.order) {
          const loaded = ordData.order as EscrowOrder;
          setOrder(loaded);
          setTemplateOverride(loaded.templateId || "");
        }
        setStatus(statData as PrimusStatus);
      })
      .catch(() => {})
      .finally(() => setLoading(false));

    return () => window.clearTimeout(t);
  }, [id]);

  useEffect(() => {
    if (!order || order.status !== "LOCKED" || !order.lockExpiresAt) {
      setRemainingText("");
      return;
    }
    const updateClock = () => {
      const diff = Math.max(0, (order.lockExpiresAt || 0) - Date.now());
      const mins = Math.floor(diff / 60000);
      const secs = Math.floor((diff % 60000) / 1000);
      setRemainingText(
        `${String(mins).padStart(2, "0")}m ${String(secs).padStart(2, "0")}s remaining`
      );
    };
    updateClock();
    const interval = window.setInterval(updateClock, 1000);
    return () => window.clearInterval(interval);
  }, [order]);

  const doCopy = async (text: string, key: string) => {
    const ok = await copyToClipboard(text);
    if (!ok) return;
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleLockOffer = async () => {
    if (!order) return;
    setBanner(null);
    setBusyAction("lock");
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(order.id)}/lock`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "lock",
          buyerAddress: buyerWallet.trim() || session?.address || DEFAULT_BUYER,
          buyerName: activeBuyerName,
        }),
      });
      const data = (await res.json()) as { order?: EscrowOrder; error?: string };
      if (!res.ok || !data.order) {
        throw new Error(data.error || "Could not lock escrow order.");
      }
      setOrder(data.order);
      setBanner({
        type: "ok",
        text: `Escrow ${data.order.id} locked for ${data.order.lockDurationMinutes} minutes. Send exact ${data.order.railLabel} payment and submit your Primus zkTLS receipt below.`,
      });
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Lock request failed.",
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleUnlockOffer = async () => {
    if (!order) return;
    setBanner(null);
    setBusyAction("unlock");
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(order.id)}/lock`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "unlock",
          actorName: activeBuyerName,
        }),
      });
      const data = (await res.json()) as { order?: EscrowOrder; error?: string };
      if (!res.ok || !data.order) {
        throw new Error(data.error || "Could not unlock order.");
      }
      setOrder(data.order);
      setBanner({
        type: "ok",
        text: `Lock released cleanly. Order ${data.order.id} is OPEN again on the live orderbook.`,
      });
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Unlock failed.",
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleLiveRelease = async () => {
    if (!order || order.status !== "LOCKED" || !order.buyerAddress) return;
    setBanner(null);

    const activeAppId = status?.appId || process.env.NEXT_PUBLIC_PRIMUS_APP_ID || "";
    if (!status?.configured || !activeAppId) {
      setBanner({
        type: "err",
        text: "Primus App ID and App Secret are not configured yet for PeerLatch. Use Simulate zkTLS Receipt Proof right below to test the full settlement and nullifier pipeline locally.",
      });
      return;
    }

    const activeTpl = templateOverride.trim();
    if (!activeTpl) {
      setBanner({
        type: "err",
        text: "Paste a Primus Marketplace Template UUID for this payment rail before starting live verification.",
      });
      return;
    }

    setBusyAction("live");
    try {
      const { PrimusZKTLS } = await import("@primuslabs/zktls-js-sdk");
      const primus = new PrimusZKTLS();
      let platform: "pc" | "android" | "ios" = "pc";
      const ua = navigator.userAgent.toLowerCase();
      if (ua.includes("android")) platform = "android";
      else if (ua.includes("iphone") || ua.includes("ipad")) platform = "ios";

      await primus.init(activeAppId, "", { platform });
      const request = primus.generateRequestParams(activeTpl, order.buyerAddress);
      request.setAttMode({ algorithmType: "proxytls" });
      request.setAdditionParams(
        JSON.stringify({
          protocol: "PeerLatch",
          orderId: order.id,
          rail: order.rail,
          recipientTagHash: order.recipientTagHash,
        })
      );
      request.setAttConditions([
        [
          {
            field: order.fieldKey,
            op: ">=",
            value: String(order.fiatAmount),
          },
        ],
      ]);

      const signRes = await fetch("/api/primus/sign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ signParams: request.toJsonString() }),
      });
      const signData = (await signRes.json()) as { signResult?: string; error?: string };
      if (!signRes.ok || !signData.signResult) {
        throw new Error(signData.error || "Server signing failed.");
      }

      const attestation = (await primus.startAttestation(
        signData.signResult
      )) as PrimusAttestation;

      const relRes = await fetch(`/api/orders/${encodeURIComponent(order.id)}/release`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          attestation,
          allowSimulation: false,
        }),
      });
      const relData = (await relRes.json()) as { order?: EscrowOrder; error?: string };
      if (!relRes.ok || !relData.order) {
        throw new Error(relData.error || "Could not verify receipt attestation.");
      }
      setOrder(relData.order);
      setBanner({
        type: "ok",
        text: `Live Primus zkTLS receipt verified! ${relData.order.cryptoAmount} ${relData.order.cryptoAsset} released to ${formatShortAddress(relData.order.buyerAddress || "")}.`,
      });
    } catch (err) {
      const e = err as { code?: string; message?: string };
      if (e?.code === "00006") {
        setBanner({
          type: "err",
          text: "Primus Chrome extension was not detected. Install it from primuslabs.xyz, refresh, and try again.",
        });
      } else {
        setBanner({
          type: "err",
          text: err instanceof Error ? err.message : "Live verification failed.",
        });
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleSimulateRelease = async () => {
    if (!order || order.status !== "LOCKED" || !order.buyerAddress) return;
    setBanner(null);
    setBusyAction("sim");
    try {
      const sampleAtt = buildSampleReceiptAttestation({
        buyerAddress: order.buyerAddress,
        order,
        paymentRef: simPaymentRef.trim() || undefined,
      });

      const relRes = await fetch(`/api/orders/${encodeURIComponent(order.id)}/release`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          attestation: sampleAtt,
          allowSimulation: true,
        }),
      });
      const relData = (await relRes.json()) as { order?: EscrowOrder; error?: string };
      if (!relRes.ok || !relData.order) {
        throw new Error(relData.error || "Settlement verification rejected.");
      }
      setOrder(relData.order);
      setBanner({
        type: "ok",
        text: `Simulation receipt verified! ${relData.order.cryptoAmount} ${relData.order.cryptoAsset} released and payment nullifier recorded permanently.`,
      });
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Simulation release failed.",
      });
    } finally {
      setBusyAction(null);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-20 text-center font-semibold text-[#6E5B50]">
        Loading Escrow Deal Room...
      </div>
    );
  }

  if (!order) {
    return (
      <div className="mx-auto max-w-4xl px-4 sm:px-6 py-20 text-center space-y-4">
        <h1 className="font-display text-[28px] font-bold text-[#16100C]">
          Escrow Order Not Found
        </h1>
        <Link
          href="/market"
          className="inline-flex items-center gap-2 rounded-xl bg-[#FF4D00] px-5 py-2.5 text-[14px] font-bold text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Return to Orderbook</span>
        </Link>
      </div>
    );
  }

  const stageIdx =
    order.status === "OPEN" ? 1 : order.status === "LOCKED" ? 2 : 4;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-10 space-y-7">
      {/* Top Breadcrumb + Live Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/market"
          className="inline-flex items-center gap-2 text-[14px] font-bold text-[#5C4B41] hover:text-[#16100C]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Orderbook</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          {status?.configured ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] px-3.5 py-1.5 text-[12.5px] font-bold text-[#059669]">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Live Primus Keys Active</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFFBEB] border border-[#FDE68A] px-3.5 py-1.5 text-[12.5px] font-bold text-[#B45309]">
              <Cpu className="h-3.5 w-3.5" />
              <span>Awaiting Fresh App ID and Secret</span>
            </span>
          )}

          {extensionReady === false && (
            <a
              href="https://primuslabs.xyz"
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full border border-[#F0DFD4] bg-white px-3.5 py-1.5 text-[12.5px] font-bold text-[#16100C] hover:border-[#FF4D00]"
            >
              Get Primus Extension
            </a>
          )}
        </div>
      </div>

      {/* 4 Stage Horizontal Progress Stepper */}
      <div className="rounded-[24px] border border-[#F0DFD4] bg-white p-6 shadow-2xs space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[13px] font-bold text-[#FF4D00] bg-[#FFF1E8] border border-[#FFD1B8] px-3 py-0.5 rounded-lg">
                Order {order.id}
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg bg-[#FFF5EF] px-2.5 py-0.5 text-[12.5px] font-bold text-[#16100C]">
                <Landmark className="h-3.5 w-3.5 text-[#FF4D00]" />
                <span>{order.railLabel}</span>
              </span>
              {remainingText && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FFFBEB] border border-[#FDE68A] px-3 py-0.5 font-mono text-[12px] font-bold text-[#B45309]">
                  <Clock className="h-3.5 w-3.5" />
                  <span>{remainingText}</span>
                </span>
              )}
            </div>
            <h1 className="font-display text-[28px] sm:text-[34px] font-bold tracking-tight text-[#16100C]">
              {order.cryptoAmount.toLocaleString("en-US")} {order.cryptoAsset} for{" "}
              {formatMoney(order.fiatAmount, order.fiatCurrency)} {order.fiatCurrency}
            </h1>
          </div>

          <div className="rounded-2xl bg-[#16100C] px-5 py-3.5 text-white shrink-0">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#FF8A4C]">
              Escrow State
            </div>
            <div className="font-display text-[20px] font-bold mt-0.5">
              {order.status === "OPEN"
                ? "Open for Buyer Lock"
                : order.status === "LOCKED"
                ? "Locked · Awaiting Proof"
                : "Verified and Released"}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-4 border-t border-[#F3E4DA]">
          {[
            { num: 1, title: "Escrow Funded", sub: "Seller locked crypto" },
            { num: 2, title: "Buyer Locked", sub: "Rate reserved safely" },
            { num: 3, title: "zkTLS Receipt", sub: "Primus proof check" },
            { num: 4, title: "Vault Released", sub: "Crypto settled" },
          ].map((st) => {
            const done = stageIdx >= st.num;
            return (
              <div
                key={st.num}
                className={`rounded-xl border p-3.5 ${
                  done
                    ? "border-[#FFD1B8] bg-[#FFF1E8]/80"
                    : "border-[#F3E4DA] bg-[#FFF8F4]"
                }`}
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-flex h-6 w-6 items-center justify-center rounded-full font-mono text-[11.5px] font-bold ${
                      done
                        ? "bg-[#FF4D00] text-white"
                        : "bg-[#F0DFD4] text-[#5C4B41]"
                    }`}
                  >
                    {st.num}
                  </span>
                  <span className="text-[13.5px] font-bold text-[#16100C]">
                    {st.title}
                  </span>
                </div>
                <div className="mt-1 text-[12px] text-[#6E5B50]">{st.sub}</div>
              </div>
            );
          })}
        </div>
      </div>

      {banner && (
        <div
          className={`flex items-start gap-2.5 rounded-2xl border px-4 py-3.5 text-[13.5px] font-semibold ${
            banner.type === "ok"
              ? "border-[#FFD1B8] bg-[#FFF1E8] text-[#9A2E00]"
              : "border-amber-300 bg-amber-50 text-amber-900"
          }`}
        >
          {banner.type === "ok" ? (
            <CheckCircle2 className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[#FF4D00]" />
          ) : (
            <AlertCircle className="mt-0.5 h-4.5 w-4.5 shrink-0 text-amber-600" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      {/* Main Split: Action Console + Right Deal Telemetry & Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        {/* Left Action Workspace */}
        <div className="lg:col-span-7 space-y-5">
          {/* Counterparty & Payment Details Sheet */}
          <div className="rounded-[24px] border border-[#F0DFD4] bg-white p-6 space-y-4 shadow-2xs">
            <h2 className="font-display text-[19px] font-bold text-[#16100C]">
              Escrow Settlement Sheet
            </h2>
            <p className="text-[14px] text-[#5C4B41]">{order.note}</p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13px]">
              <div className="rounded-xl border border-[#F3E4DA] bg-[#FFF8F4] p-3.5">
                <div className="text-[11px] font-bold uppercase text-[#6E5B50]">
                  Seller Desk
                </div>
                <div className="mt-0.5 font-bold text-[#16100C]">
                  {order.sellerName}
                </div>
                <div className="font-mono text-[11.5px] text-[#6E5B50]">
                  {formatShortAddress(order.sellerAddress)}
                </div>
              </div>

              <div className="rounded-xl border border-[#F3E4DA] bg-[#FFF8F4] p-3.5">
                <div className="text-[11px] font-bold uppercase text-[#6E5B50]">
                  Locked Buyer
                </div>
                <div className="mt-0.5 font-bold text-[#16100C]">
                  {order.buyerName || "Awaiting Buyer Lock"}
                </div>
                <div className="font-mono text-[11.5px] text-[#6E5B50]">
                  {order.buyerAddress
                    ? formatShortAddress(order.buyerAddress)
                    : "Open to any wallet"}
                </div>
              </div>

              <div className="rounded-xl border border-[#F3E4DA] bg-[#FFF8F4] p-3.5">
                <div className="text-[11px] font-bold uppercase text-[#6E5B50]">
                  Masked Seller {order.railLabel} Tag
                </div>
                <div className="mt-0.5 font-mono text-[13.5px] font-bold text-[#FF4D00]">
                  {order.maskedPayTag}
                </div>
              </div>

              <div className="rounded-xl border border-[#F3E4DA] bg-[#FFF8F4] p-3.5">
                <div className="text-[11px] font-bold uppercase text-[#6E5B50]">
                  Verified zkTLS Rule
                </div>
                <div className="mt-0.5 font-semibold text-[#16100C]">
                  {order.conditionDisplay}
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-[#F0DFD4] bg-[#16100C] p-3.5 text-white flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#FF8A4C]">
                  Keccak256 Recipient Tag Hash
                </div>
                <div className="mt-0.5 truncate font-mono text-[11.5px] text-[#FFE8DB]">
                  {order.recipientTagHash}
                </div>
              </div>
              <button
                type="button"
                onClick={() => doCopy(order.recipientTagHash, "tagHash")}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-[11.5px] font-bold hover:bg-[#FF4D00] transition"
              >
                {copiedKey === "tagHash" ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#FF8A4C]" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Interactive Step Card Based on Status */}
          {order.status === "OPEN" && (
            <div className="rounded-[24px] border-2 border-[#FF4D00]/35 bg-white p-6 space-y-4 shadow-sm">
              <div className="flex items-center gap-2 text-[#FF4D00]">
                <Lock className="h-5 w-5" />
                <h2 className="font-display text-[20px] font-bold text-[#16100C]">
                  Step 2: Lock This Escrow Offer as Buyer
                </h2>
              </div>
              <p className="text-[14px] text-[#5C4B41]">
                Locking reserves {order.cryptoAmount} {order.cryptoAsset} exclusively
                for your wallet for {order.lockDurationMinutes} minutes so you
                can complete the off chain {order.railLabel} transfer safely.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-bold text-[#16100C] mb-1">
                    Buyer EVM Wallet Address
                  </label>
                  <input
                    type="text"
                    value={buyerWallet}
                    onChange={(e) => setBuyerWallet(e.target.value)}
                    placeholder={session?.address || DEFAULT_BUYER}
                    className="w-full rounded-xl border border-[#E8D1C3] bg-[#FFF8F4] px-3.5 py-2.5 font-mono text-[12.5px] outline-none focus:border-[#FF4D00] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-bold text-[#16100C] mb-1">
                    Buyer Display Name
                  </label>
                  <input
                    type="text"
                    value={buyerName}
                    onChange={(e) => setBuyerName(e.target.value)}
                    placeholder={session?.displayName || "Desk Buyer"}
                    className="w-full rounded-xl border border-[#E8D1C3] bg-[#FFF8F4] px-3.5 py-2.5 text-[13.5px] font-semibold outline-none focus:border-[#FF4D00] focus:bg-white"
                  />
                </div>
              </div>

              <button
                type="button"
                disabled={busyAction !== null}
                onClick={handleLockOffer}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF4D00] px-5 py-3.5 text-[15px] font-bold text-white hover:bg-[#E04300] transition disabled:opacity-60"
              >
                {busyAction === "lock" ? (
                  <Loader2 className="h-4.5 w-4.5 animate-spin" />
                ) : (
                  <Lock className="h-4.5 w-4.5" />
                )}
                <span>Lock Escrow Offer ({order.lockDurationMinutes}m Window)</span>
              </button>
            </div>
          )}

          {order.status === "LOCKED" && (
            <div className="rounded-[24px] border-2 border-[#FF4D00]/40 bg-white p-6 space-y-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-5 w-5 text-[#FF4D00]" />
                  <h2 className="font-display text-[20px] font-bold text-[#16100C]">
                    Step 3: Submit Primus zkTLS Payment Receipt
                  </h2>
                </div>
                <span className="font-mono text-[12px] font-bold text-[#FF4D00]">
                  Buyer: {formatShortAddress(activeBuyerWallet)}
                </span>
              </div>

              <p className="text-[14px] leading-relaxed text-[#5C4B41]">
                Send exactly{" "}
                <strong className="text-[#16100C]">
                  {formatMoney(order.fiatAmount, order.fiatCurrency)} {order.fiatCurrency}
                </strong>{" "}
                via <strong className="text-[#16100C]">{order.railLabel}</strong> to{" "}
                <strong className="font-mono text-[#FF4D00]">{order.maskedPayTag}</strong>,
                then verify your payment receipt with Primus zkTLS to release{" "}
                <strong className="text-[#16100C]">
                  {order.cryptoAmount} {order.cryptoAsset}
                </strong>{" "}
                automatically.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11.5px] font-bold text-[#6E5B50] mb-1">
                    Primus Marketplace Template UUID
                  </label>
                  <input
                    type="text"
                    value={templateOverride}
                    onChange={(e) => setTemplateOverride(e.target.value)}
                    placeholder="Paste Primus Template UUID for live proof"
                    className="w-full rounded-xl border border-[#E8D1C3] bg-[#FFF8F4] px-3 py-2 font-mono text-[12px] outline-none focus:border-[#FF4D00] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11.5px] font-bold text-[#6E5B50] mb-1">
                    Simulation Receipt Reference (Optional)
                  </label>
                  <input
                    type="text"
                    value={simPaymentRef}
                    onChange={(e) => setSimPaymentRef(e.target.value)}
                    placeholder="Auto generated unique transfer ID"
                    className="w-full rounded-xl border border-[#E8D1C3] bg-[#FFF8F4] px-3 py-2 font-mono text-[12px] outline-none focus:border-[#FF4D00] focus:bg-white"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={handleLiveRelease}
                  className="flex-1 min-w-[210px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF4D00] px-5 py-3.5 text-[14px] font-bold text-white hover:bg-[#E04300] transition disabled:opacity-60"
                >
                  {busyAction === "live" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ShieldCheck className="h-4 w-4" />
                  )}
                  <span>Verify Live zkTLS Receipt</span>
                </button>

                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={handleSimulateRelease}
                  className="flex-1 min-w-[210px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#16100C] px-5 py-3.5 text-[14px] font-bold text-white hover:bg-[#291D16] transition disabled:opacity-60"
                >
                  {busyAction === "sim" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4 text-[#FF8A4C]" />
                  )}
                  <span>Simulate zkTLS Receipt Proof</span>
                </button>
              </div>

              <div className="pt-3 border-t border-[#F3E4DA] flex items-center justify-between gap-3">
                <span className="text-[12.5px] text-[#6E5B50]">
                  Changed your mind before sending fiat?
                </span>
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={handleUnlockOffer}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#F0DFD4] bg-[#FFF8F4] px-3.5 py-2 text-[12.5px] font-bold text-[#5C4B41] hover:text-[#16100C] hover:border-[#16100C] transition"
                >
                  <RefreshCcw className="h-3.5 w-3.5" />
                  <span>Cancel Lock and Reopen</span>
                </button>
              </div>
            </div>
          )}

          {order.status === "RELEASED" && order.settlement && (
            <div className="rounded-[24px] border-2 border-[#FF4D00] bg-[#16100C] p-6 sm:p-7 text-white space-y-5 shadow-lg">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#FF4D00] text-white">
                    <CheckCircle2 className="h-5 w-5" />
                  </span>
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#FF8A4C]">
                      Cryptographic Settlement Certificate
                    </div>
                    <h2 className="font-display text-[21px] font-bold">
                      {order.cryptoAmount} {order.cryptoAsset} Released Automatically
                    </h2>
                  </div>
                </div>
                <span className="rounded-full bg-[#FF4D00]/20 border border-[#FF4D00]/40 px-3 py-1 font-mono text-[12px] font-bold text-[#FF8A4C]">
                  {order.settlement.receiptId}
                </span>
              </div>

              <div className="rounded-2xl border border-[#3B281D] bg-[#211711] p-4 font-mono text-[11.5px] space-y-2 break-all">
                <div>
                  <span className="text-[#B8A295]">paymentNullifier: </span>
                  <span className="text-[#FF8A4C]">
                    {order.settlement.paymentNullifier}
                  </span>
                </div>
                <div>
                  <span className="text-[#B8A295]">attestorAddress: </span>
                  <span className="text-white">
                    {order.settlement.attestorAddress}
                  </span>
                </div>
                <div>
                  <span className="text-[#B8A295]">verifiedFiatAmount: </span>
                  <span className="text-white">
                    {formatMoney(
                      order.settlement.verifiedFiatAmount,
                      order.settlement.fiatCurrency
                    )}{" "}
                    {order.settlement.fiatCurrency} ({order.settlement.paymentRefMasked})
                  </span>
                </div>
                <div>
                  <span className="text-[#B8A295]">verificationMode: </span>
                  <span className="text-[#FF8A4C]">
                    {order.settlement.mode === "live"
                      ? "Live Primus zkTLS Attestation"
                      : "Local Simulation Verification"}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() =>
                    doCopy(
                      JSON.stringify(order.settlement, null, 2),
                      "receiptJson"
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-4 py-2.5 text-[13px] font-bold text-white hover:bg-[#FF4D00] transition"
                >
                  {copiedKey === "receiptJson" ? (
                    <>
                      <Check className="h-4 w-4 text-[#FF8A4C]" />
                      <span>Copied Receipt JSON</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" />
                      <span>Copy Receipt JSON</span>
                    </>
                  )}
                </button>

                <Link
                  href={`/vault?order=${encodeURIComponent(order.id)}`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF4D00] px-4 py-2.5 text-[13px] font-bold text-white hover:bg-[#FF641F] transition"
                >
                  <Code2 className="h-4 w-4" />
                  <span>Inspect On Chain Calldata</span>
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* Right: Chronological Deal Audit Timeline */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-[24px] border border-[#F0DFD4] bg-white p-6 space-y-5 shadow-2xs">
            <div className="flex items-center justify-between border-b border-[#F3E4DA] pb-4">
              <div className="inline-flex items-center gap-2">
                <Fingerprint className="h-5 w-5 text-[#FF4D00]" />
                <h2 className="font-display text-[18px] font-bold text-[#16100C]">
                  Escrow Audit Timeline
                </h2>
              </div>
              <span className="font-mono text-[12px] font-bold text-[#6E5B50]">
                {order.timeline.length} Events
              </span>
            </div>

            <div className="space-y-4">
              {order.timeline.map((ev, i) => (
                <div key={ev.id} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#FFF1E8] border border-[#FFD1B8] font-mono text-[11px] font-bold text-[#FF4D00]">
                      {i + 1}
                    </span>
                    {i < order.timeline.length - 1 && (
                      <span className="w-0.5 flex-1 bg-[#F0DFD4] my-1" />
                    )}
                  </div>
                  <div className="pb-2 space-y-0.5">
                    <div className="text-[14px] font-bold text-[#16100C]">
                      {ev.title}
                    </div>
                    <p className="text-[13px] text-[#5C4B41]">{ev.detail}</p>
                    <div className="font-mono text-[11px] text-[#857064]">
                      Actor: {ev.actor}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-[22px] border border-[#F0DFD4] bg-[#FFF8F4] p-5 space-y-2.5 text-[13px] text-[#5C4B41]">
            <div className="font-display font-bold text-[#16100C] flex items-center gap-2">
              <ShieldCheck className="h-4.5 w-4.5 text-[#FF4D00]" />
              <span>Zero Replay Guarantee</span>
            </div>
            <p className="leading-relaxed">
              Trying to reuse the same payment reference across a second escrow
              order is automatically blocked with HTTP 409 because every settled
              receipt burns a permanent keccak256 nullifier.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
