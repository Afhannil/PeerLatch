import { NextResponse } from "next/server";

export async function GET() {
  const appId = (
    process.env.PRIMUS_APP_ID ||
    process.env.NEXT_PUBLIC_PRIMUS_APP_ID ||
    ""
  ).trim();
  const appSecret = (process.env.PRIMUS_APP_SECRET || "").trim();

  const hasAppId = appId.length > 0;
  const hasAppSecret = appSecret.length > 0;

  return NextResponse.json({
    configured: hasAppId && hasAppSecret,
    hasAppId,
    hasAppSecret,
    appId: hasAppId ? appId : null,
    appIdPreview: hasAppId ? `${appId.slice(0, 6)}...${appId.slice(-4)}` : null,
    templates: {
      wise: (process.env.NEXT_PUBLIC_WISE_TEMPLATE_ID || "").trim(),
      revolut: (process.env.NEXT_PUBLIC_REVOLUT_TEMPLATE_ID || "").trim(),
      paypal: (process.env.NEXT_PUBLIC_PAYPAL_TEMPLATE_ID || "").trim(),
      binancepay: (
        process.env.NEXT_PUBLIC_BINANCE_TEMPLATE_ID ||
        "369e1db8-47c9-4dc6-85b5-037cd02d3383"
      ).trim(),
    },
  });
}
