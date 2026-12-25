import { NextRequest, NextResponse } from "next/server";
import { lockOrder, unlockOrder } from "@/lib/escrowStore";

export const runtime = "nodejs";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = (await req.json()) as {
      action?: "lock" | "unlock";
      buyerAddress?: string;
      buyerName?: string;
      actorName?: string;
    };

    if (body.action === "unlock") {
      const res = unlockOrder({
        id,
        actorName: body.actorName || "Escrow Participant",
      });
      if (!res.ok) {
        return NextResponse.json(
          { error: res.error, code: res.code },
          { status: res.status }
        );
      }
      return NextResponse.json({ order: res.order });
    }

    const buyerAddress = body.buyerAddress?.trim() || "";
    if (!/^0x[a-fA-F0-9]{40}$/.test(buyerAddress)) {
      return NextResponse.json(
        { error: "Enter a valid 42 character EVM buyer wallet address." },
        { status: 400 }
      );
    }

    const res = lockOrder({
      id,
      buyerAddress,
      buyerName: body.buyerName || "Verified Buyer",
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: res.error, code: res.code },
        { status: res.status }
      );
    }

    return NextResponse.json({ order: res.order });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not update lock state.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
