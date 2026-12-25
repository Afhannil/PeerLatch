import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getAddress } from "ethers";
import {
  computePaymentNullifier,
  finalizeOrderRelease,
  getOrderById,
  hasUsedNullifier,
  signSettlementReceipt,
} from "@/lib/escrowStore";
import {
  PRIMUS_PRODUCTION_ATTESTOR,
  verifyPrimusAttestationSignature,
} from "@/lib/primusServer";
import type { PrimusAttestation, SettlementReceipt } from "@/lib/types";

export const runtime = "nodejs";

const MAX_ATTESTATION_AGE_MS = 15 * 60 * 1000;

interface ReleaseBody {
  attestation?: PrimusAttestation;
  allowSimulation?: boolean;
}

function validateAttestationSchema(att: PrimusAttestation | undefined): string[] {
  const issues: string[] = [];
  if (!att || typeof att !== "object") return ["Attestation payload is missing."];
  if (!att.recipient || !/^0x[a-fA-F0-9]{40}$/.test(att.recipient)) {
    issues.push("Recipient inside attestation must be a valid 42 character EVM address.");
  }
  if (!att.request?.url) issues.push("Request URL is missing inside attestation.");
  if (typeof att.data !== "string") issues.push("Attestation data must be a JSON string.");
  if (typeof att.timestamp !== "number" || att.timestamp <= 0) {
    issues.push("Attestation timestamp is invalid.");
  }
  if (!Array.isArray(att.signatures) || att.signatures.length === 0) {
    issues.push("Cryptographic attestor signature is required.");
  }
  return issues;
}

function parseAttestedData(raw: string): Record<string, string | number | boolean> {
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, string | number | boolean>;
    }
    return {};
  } catch {
    return {};
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = (await req.json()) as ReleaseBody;
    const attestation = body.attestation;

    const order = getOrderById(id);
    if (!order) {
      return NextResponse.json({ error: "Escrow order not found." }, { status: 404 });
    }

    if (order.status !== "LOCKED" || !order.buyerAddress) {
      return NextResponse.json(
        {
          error: `Order ${order.id} must be LOCKED by a buyer before releasing funds (current status: ${order.status}).`,
          code: "ORDER_NOT_LOCKED",
        },
        { status: 409 }
      );
    }

    const issues = validateAttestationSchema(attestation);
    if (issues.length > 0 || !attestation) {
      return NextResponse.json({ error: issues[0], issues }, { status: 400 });
    }

    if (attestation.recipient.toLowerCase() !== order.buyerAddress.toLowerCase()) {
      return NextResponse.json(
        {
          error: "Attestation recipient does not match the wallet that locked this escrow order.",
          code: "BUYER_MISMATCH",
        },
        { status: 403 }
      );
    }

    const sigCheck = verifyPrimusAttestationSignature(attestation);
    const signatureVerified = sigCheck.valid;
    const allowSimulation = body.allowSimulation === true;

    if (!signatureVerified && !allowSimulation) {
      return NextResponse.json(
        {
          error:
            "Cryptographic Primus attestor signature verification failed. Generate a live receipt proof with the Primus Chrome extension.",
          code: "INVALID_SIGNATURE",
          signatureVerified: false,
        },
        { status: 422 }
      );
    }

    const ageMs = Math.max(0, Date.now() - attestation.timestamp);
    if (signatureVerified && ageMs > MAX_ATTESTATION_AGE_MS) {
      return NextResponse.json(
        {
          error: "Attestation expired. Generate a fresh zkTLS payment proof within 15 minutes.",
          code: "EXPIRED_ATTESTATION",
        },
        { status: 422 }
      );
    }

    const dataObj = parseAttestedData(attestation.data);
    const amountRaw =
      dataObj[order.fieldKey] ??
      dataObj.transferAmount ??
      dataObj.settledAmount ??
      dataObj.captureAmount ??
      dataObj.orderAmount ??
      dataObj.amount;
    const verifiedFiatAmount = Number(amountRaw ?? order.fiatAmount);

    if (!Number.isFinite(verifiedFiatAmount) || verifiedFiatAmount < order.fiatAmount) {
      return NextResponse.json(
        {
          error: `Verified payment amount (${verifiedFiatAmount}) is below the required escrow settlement amount (${order.fiatAmount} ${order.fiatCurrency}).`,
          code: "INSUFFICIENT_PAYMENT",
        },
        { status: 422 }
      );
    }

    const rawPaymentRef = String(
      dataObj.paymentRef ||
        dataObj.transferId ||
        dataObj.transactionId ||
        `TX${order.id}${String(attestation.timestamp).slice(-5)}`
    );

    const paymentNullifier = computePaymentNullifier({
      rail: order.rail,
      paymentRef: rawPaymentRef,
      fiatAmount: verifiedFiatAmount,
      recipientTagHash: order.recipientTagHash,
    });

    if (hasUsedNullifier(paymentNullifier)) {
      return NextResponse.json(
        {
          error:
            "Replay blocked. This off chain payment receipt nullifier has already settled another escrow order.",
          code: "NULLIFIER_USED",
        },
        { status: 409 }
      );
    }

    const maskedRef =
      rawPaymentRef.length > 5
        ? `${rawPaymentRef.slice(0, 3)}***${rawPaymentRef.slice(-2)}`
        : "TX***";

    const receiptBase: Omit<SettlementReceipt, "receiptToken" | "attestation"> = {
      receiptId: `RCPT${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
      orderId: order.id,
      paymentNullifier,
      paymentRefMasked: maskedRef,
      verifiedFiatAmount,
      fiatCurrency: order.fiatCurrency,
      mode: signatureVerified ? "live" : "simulation",
      signatureVerified,
      attestorAddress:
        attestation.attestors?.[0]?.attestorAddr || PRIMUS_PRODUCTION_ATTESTOR,
      buyerAddress: getAddress(order.buyerAddress.toLowerCase()),
      sellerAddress: getAddress(order.sellerAddress.toLowerCase()),
      cryptoAsset: order.cryptoAsset,
      cryptoAmount: order.cryptoAmount,
      conditionSummary: order.conditionDisplay,
      attestedAt: attestation.timestamp,
      settledAt: Date.now(),
    };

    const receipt: SettlementReceipt = {
      ...receiptBase,
      receiptToken: signSettlementReceipt(receiptBase),
      attestation,
    };

    const settledOrder = finalizeOrderRelease({ id: order.id, receipt });
    return NextResponse.json({
      released: true,
      order: settledOrder,
      receipt,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not verify escrow release.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
