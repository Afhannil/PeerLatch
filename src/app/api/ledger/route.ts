import { NextRequest, NextResponse } from "next/server";
import { getDeskMetrics, listNullifiers, listOrders } from "@/lib/escrowStore";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const format = req.nextUrl.searchParams.get("format") || "json";
  const statusFilter = req.nextUrl.searchParams.get("status")?.toUpperCase() || "";
  const allOrders = listOrders();
  const filtered = statusFilter
    ? allOrders.filter((o) => o.status === statusFilter)
    : allOrders;

  if (format === "csv") {
    const header =
      "orderId,status,rail,cryptoAmount,cryptoAsset,fiatAmount,fiatCurrency,sellerAddress,buyerAddress,paymentNullifier";
    const rows = filtered.map(
      (o) =>
        `${o.id},${o.status},${o.railLabel},${o.cryptoAmount},${o.cryptoAsset},${o.fiatAmount},${o.fiatCurrency},${o.sellerAddress},${o.buyerAddress || ""},${o.settlement?.paymentNullifier || ""}`
    );
    return new NextResponse([header, ...rows].join("\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="peerlatch-settlement-ledger.csv"',
      },
    });
  }

  return NextResponse.json({
    metrics: getDeskMetrics(),
    nullifiers: listNullifiers(),
    orders: filtered,
  });
}
