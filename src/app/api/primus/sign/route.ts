import { NextRequest, NextResponse } from "next/server";
import { signPrimusRequest } from "@/lib/primusServer";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { signParams?: string };
    const signParams = body?.signParams;

    if (!signParams || typeof signParams !== "string") {
      return NextResponse.json(
        { error: "Missing signParams payload." },
        { status: 400 }
      );
    }

    const appId = (
      process.env.PRIMUS_APP_ID ||
      process.env.NEXT_PUBLIC_PRIMUS_APP_ID ||
      ""
    ).trim();
    const rawSecret = (process.env.PRIMUS_APP_SECRET || "").trim();

    if (!appId || !rawSecret) {
      return NextResponse.json(
        {
          error:
            "Primus server credentials are not configured yet for PeerLatch. Add your App ID and App Secret in the server environment file.",
          code: "MISSING_CREDENTIALS",
        },
        { status: 503 }
      );
    }

    try {
      JSON.parse(signParams);
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON inside signParams." },
        { status: 400 }
      );
    }

    const signResult = await signPrimusRequest(signParams, rawSecret);
    return NextResponse.json({ signResult, signedAt: Date.now() });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to sign zkTLS request.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
