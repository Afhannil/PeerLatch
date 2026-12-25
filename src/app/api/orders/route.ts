import { NextRequest, NextResponse } from "next/server";
import {
  createEscrowOrder,
  getDeskMetrics,
  listOrders,
} from "@/lib/escrowStore";
import type { CryptoAsset, FiatCurrency, PaymentRail } from "@/lib/types";

export const runtime = "nodejs";

const VALID_ASSETS: CryptoAsset[] = ["USDC", "USDT", "ETH"];
const VALID_FIATS: FiatCurrency[] = ["USD", "EUR", "GBP"];
const VALID_RAILS: PaymentRail[] = ["wise", "revolut", "paypal", "binancepay"];

export async function GET() {
  const orders = listOrders();
  const metrics = getDeskMetrics();
  return NextResponse.json({ orders, metrics });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      sellerAddress?: string;
      sellerName?: string;
      cryptoAsset?: CryptoAsset;
      cryptoAmount?: number;
      fiatCurrency?: FiatCurrency;
      fiatAmount?: number;
      rail?: PaymentRail;
      rawPayTag?: string;
      lockDurationMinutes?: number;
      templateId?: string;
      note?: string;
    };

    const sellerAddress = body.sellerAddress?.trim() || "";
    if (!/^0x[a-fA-F0-9]{40}$/.test(sellerAddress)) {
      return NextResponse.json(
        { error: "Enter a valid 42 character EVM seller wallet address." },
        { status: 400 }
      );
    }

    const cryptoAsset = body.cryptoAsset || "USDC";
    const fiatCurrency = body.fiatCurrency || "USD";
    const rail = body.rail || "wise";
    const cryptoAmount = Number(body.cryptoAmount);
    const fiatAmount = Number(body.fiatAmount);
    const rawPayTag = body.rawPayTag?.trim() || "";

    if (!VALID_ASSETS.includes(cryptoAsset)) {
      return NextResponse.json({ error: "Unsupported crypto asset." }, { status: 400 });
    }
    if (!VALID_FIATS.includes(fiatCurrency)) {
      return NextResponse.json({ error: "Unsupported fiat currency." }, { status: 400 });
    }
    if (!VALID_RAILS.includes(rail)) {
      return NextResponse.json({ error: "Unsupported payment rail." }, { status: 400 });
    }
    if (!Number.isFinite(cryptoAmount) || cryptoAmount <= 0) {
      return NextResponse.json({ error: "Crypto amount must be greater than zero." }, { status: 400 });
    }
    if (!Number.isFinite(fiatAmount) || fiatAmount < 10) {
      return NextResponse.json({ error: "Fiat settlement amount must be at least 10." }, { status: 400 });
    }
    if (rawPayTag.length < 3) {
      return NextResponse.json(
        { error: "Enter a payment tag or email to hash privately for verification." },
        { status: 400 }
      );
    }

    const lockDurationMinutes = Math.max(
      15,
      Math.min(120, Math.round(Number(body.lockDurationMinutes) || 30))
    );

    const order = createEscrowOrder({
      sellerAddress,
      sellerName: body.sellerName || "Liquidity Seller",
      cryptoAsset,
      cryptoAmount,
      fiatCurrency,
      fiatAmount,
      rail,
      rawPayTag,
      lockDurationMinutes,
      templateId: body.templateId,
      note: body.note,
    });

    return NextResponse.json({ order }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not create escrow order.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
