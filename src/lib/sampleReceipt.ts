import type { EscrowOrder, PrimusAttestation } from "./types";
import { PRIMUS_PRODUCTION_ATTESTOR } from "./primusServer";

const RAIL_ENDPOINTS: Record<EscrowOrder["rail"], string> = {
  wise: "https://api.wise.com/v1/transfers/receipt",
  revolut: "https://app.revolut.com/api/retail/transaction/receipt",
  paypal: "https://api.paypal.com/v2/payments/captures/receipt",
  binancepay: "https://www.binance.com/bapi/pay/v1/private/binance-pay/order/detail",
};

export function buildSampleReceiptAttestation(params: {
  buyerAddress: string;
  order: Pick<
    EscrowOrder,
    "id" | "rail" | "fiatAmount" | "fiatCurrency" | "recipientTagHash" | "fieldKey"
  >;
  paymentRef?: string;
  timestamp?: number;
}): PrimusAttestation {
  const ts = params.timestamp ?? Date.now();
  const refCode =
    params.paymentRef ||
    `TX${params.order.id.slice(-4)}${String(ts).slice(-6)}`;

  const payload = {
    [params.order.fieldKey]: String(params.order.fiatAmount),
    currency: params.order.fiatCurrency,
    status: "COMPLETED",
    recipientHash: params.order.recipientTagHash,
    paymentRef: refCode,
  };

  return {
    recipient: params.buyerAddress,
    request: {
      url: RAIL_ENDPOINTS[params.order.rail],
      header: JSON.stringify({ Accept: "application/json" }),
      method: "GET",
      body: "",
    },
    reponseResolve: [
      {
        keyName: params.order.fieldKey,
        parseType: "json",
        parsePath: `$.${params.order.fieldKey}`,
      },
      {
        keyName: "status",
        parseType: "json",
        parsePath: "$.status",
      },
      {
        keyName: "paymentRef",
        parseType: "json",
        parsePath: "$.paymentRef",
      },
    ],
    data: JSON.stringify(payload),
    attConditions: JSON.stringify([
      [
        {
          field: params.order.fieldKey,
          op: ">=",
          value: String(params.order.fiatAmount),
        },
        {
          field: "recipientHash",
          op: "SHA256",
        },
      ],
    ]),
    timestamp: ts,
    additionParams: JSON.stringify({
      protocol: "PeerLatch",
      orderId: params.order.id,
      rail: params.order.rail,
    }),
    attestors: [
      {
        attestorAddr: PRIMUS_PRODUCTION_ATTESTOR,
        url: "https://attestor.primuslabs.xyz",
      },
    ],
    signatures: [
      "0x6b2f91e044a1c88b3d7f2019c5a8e1107c4a92f6b8e0d123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef01231b",
    ],
  };
}
