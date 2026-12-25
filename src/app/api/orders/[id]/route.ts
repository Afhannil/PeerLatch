import { NextResponse } from "next/server";
import { getOrderById } from "@/lib/escrowStore";

export const runtime = "nodejs";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const order = getOrderById(id);
  if (!order) {
    return NextResponse.json({ error: "Escrow order not found." }, { status: 404 });
  }
  return NextResponse.json({ order });
}
