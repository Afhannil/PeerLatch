import crypto from "crypto";
import fs from "fs";
import path from "path";
import { getAddress, keccak256, solidityPacked } from "ethers";
import type {
  CryptoAsset,
  EscrowOrder,
  FiatCurrency,
  PaymentRail,
  SettlementReceipt,
} from "./types";
import { PRIMUS_PRODUCTION_ATTESTOR } from "./primusServer";

const DATA_DIR =
  process.env.VERCEL === "1"
    ? path.join("/tmp", "peerlatch-data")
    : path.join(process.cwd(), ".data");
const STATE_FILE = path.join(DATA_DIR, "peerlatch.json");

interface PersistedState {
  orders: EscrowOrder[];
  usedNullifiers: string[];
  nextNumericId: number;
}

export const RAIL_CONFIG: Record<
  PaymentRail,
  {
    label: string;
    fieldKey: string;
    defaultTemplateId: string;
    settlementEta: string;
    currencies: FiatCurrency[];
  }
> = {
  wise: {
    label: "Wise",
    fieldKey: "transferAmount",
    defaultTemplateId: "",
    settlementEta: "Under 2 Minutes",
    currencies: ["USD", "EUR", "GBP"],
  },
  revolut: {
    label: "Revolut",
    fieldKey: "settledAmount",
    defaultTemplateId: "",
    settlementEta: "Instant Rail",
    currencies: ["EUR", "USD", "GBP"],
  },
  paypal: {
    label: "PayPal",
    fieldKey: "captureAmount",
    defaultTemplateId: "",
    settlementEta: "Under 3 Minutes",
    currencies: ["USD", "EUR", "GBP"],
  },
  binancepay: {
    label: "Binance Pay",
    fieldKey: "orderAmount",
    defaultTemplateId: "369e1db8-47c9-4dc6-85b5-037cd02d3383",
    settlementEta: "Instant Rail",
    currencies: ["USD", "EUR"],
  },
};

function getReceiptHmacSecret(): string {
  return (
    process.env.PEERLATCH_RECEIPT_SECRET ||
    process.env.PRIMUS_APP_SECRET ||
    "peerlatch_local_dev_hmac_key_2026"
  );
}

export function hashRecipientTag(rail: PaymentRail, rawTag: string): string {
  const normalized = `${rail}:${rawTag.trim().toLowerCase()}`;
  return keccak256(solidityPacked(["string"], [normalized]));
}

export function maskPayTag(rawTag: string): string {
  const t = rawTag.trim();
  if (t.length <= 4) return "****";
  if (t.includes("@")) {
    const [user, dom] = t.split("@");
    return `${user.slice(0, 2)}***@${dom}`;
  }
  return `${t.slice(0, 3)}***${t.slice(-2)}`;
}

export function computePaymentNullifier(params: {
  rail: PaymentRail;
  paymentRef: string;
  fiatAmount: number;
  recipientTagHash: string;
}): string {
  return keccak256(
    solidityPacked(
      ["string", "string", "uint256", "bytes32"],
      [
        params.rail,
        params.paymentRef.trim().toUpperCase(),
        BigInt(Math.round(params.fiatAmount * 100)),
        params.recipientTagHash,
      ]
    )
  );
}

export function signSettlementReceipt(
  receipt: Omit<SettlementReceipt, "receiptToken" | "attestation">
): string {
  const payload = Buffer.from(JSON.stringify(receipt), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getReceiptHmacSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

function normAddr(addr: string): string {
  return getAddress(addr.toLowerCase());
}

function makeSeedState(): PersistedState {
  const baseTs = 1766500000000;
  const tag1 = hashRecipientTag("wise", "nordic.desk@wise.example");
  const tag2 = hashRecipientTag("revolut", "@velatreasury");
  const tag3 = hashRecipientTag("paypal", "harbor.desk@paypal.example");
  const tag4 = hashRecipientTag("binancepay", "cedar.pay.8821");
  const tag5 = hashRecipientTag("wise", "alder.capital@wise.example");
  const tag6 = hashRecipientTag("revolut", "@pineotc");

  const null5 = computePaymentNullifier({
    rail: "wise",
    paymentRef: "WS94820114",
    fiatAmount: 3400,
    recipientTagHash: tag5,
  });

  const null6 = computePaymentNullifier({
    rail: "revolut",
    paymentRef: "RV77201938",
    fiatAmount: 3960,
    recipientTagHash: tag6,
  });

  const baseReceipt5: Omit<SettlementReceipt, "receiptToken" | "attestation"> = {
    receiptId: "RCPT5091A2",
    orderId: "PL1005",
    paymentNullifier: null5,
    paymentRefMasked: "WS9***14",
    verifiedFiatAmount: 3400,
    fiatCurrency: "USD",
    mode: "simulation",
    signatureVerified: false,
    attestorAddress: PRIMUS_PRODUCTION_ATTESTOR,
    buyerAddress: normAddr("0x8A21f7B9E03c4d198a3bF5e02C1847A920E5c104"),
    sellerAddress: normAddr("0x91B0d4e21a6c8F209A3b120e4471F9c08A11d420"),
    cryptoAsset: "USDC",
    cryptoAmount: 3400,
    conditionSummary: "Wise Transfer >= $3,400 USD + SHA256 Recipient Match",
    attestedAt: baseTs - 3400000,
    settledAt: baseTs - 3380000,
  };

  const baseReceipt6: Omit<SettlementReceipt, "receiptToken" | "attestation"> = {
    receiptId: "RCPT6124E8",
    orderId: "PL1006",
    paymentNullifier: null6,
    paymentRefMasked: "RV7***38",
    verifiedFiatAmount: 3960,
    fiatCurrency: "USD",
    mode: "simulation",
    signatureVerified: false,
    attestorAddress: PRIMUS_PRODUCTION_ATTESTOR,
    buyerAddress: normAddr("0x3F90c2A18b4E7d201c9084E7a2C19dB40a11E908"),
    sellerAddress: normAddr("0xC284a910F4e21b8091C7d3A1084e9021B5F7a210"),
    cryptoAsset: "ETH",
    cryptoAmount: 1.2,
    conditionSummary: "Revolut Settled >= $3,960 USD + SHA256 Recipient Match",
    attestedAt: baseTs - 7200000,
    settledAt: baseTs - 7170000,
  };

  const orders: EscrowOrder[] = [
    {
      id: "PL1001",
      numericId: 1001,
      sellerAddress: normAddr("0x5E20a184C9b3d10248F6109a3c4B728E1094c312"),
      sellerName: "Nordic Liquidity Desk",
      buyerAddress: null,
      buyerName: null,
      cryptoAsset: "USDC",
      cryptoAmount: 1250,
      fiatCurrency: "USD",
      fiatAmount: 1250,
      unitRate: 1.0,
      rail: "wise",
      railLabel: "Wise",
      maskedPayTag: "no***@wise.example",
      recipientTagHash: tag1,
      templateId: "",
      fieldKey: "transferAmount",
      conditionDisplay: "Wise Amount >= $1,250 USD + Private Recipient Hash",
      lockDurationMinutes: 30,
      lockExpiresAt: null,
      status: "OPEN",
      createdAt: baseTs - 900000,
      updatedAt: baseTs - 900000,
      note: "Fast Wise USD settlement. Release executes automatically once Primus zkTLS verifies your transfer receipt.",
      timeline: [
        {
          id: "EV1001A",
          type: "CREATED",
          title: "Escrow Vault Funded",
          detail: "Seller locked 1,250 USDC for Wise USD settlement.",
          actor: "Nordic Liquidity Desk",
          timestamp: baseTs - 900000,
        },
      ],
      settlement: null,
    },
    {
      id: "PL1002",
      numericId: 1002,
      sellerAddress: normAddr("0xB419e7c208A14F62309b1E74d20C8412a98E1004"),
      sellerName: "Vela Treasury",
      buyerAddress: null,
      buyerName: null,
      cryptoAsset: "ETH",
      cryptoAmount: 0.65,
      fiatCurrency: "EUR",
      fiatAmount: 1950,
      unitRate: 3000,
      rail: "revolut",
      railLabel: "Revolut",
      maskedPayTag: "@ve***ry",
      recipientTagHash: tag2,
      templateId: "",
      fieldKey: "settledAmount",
      conditionDisplay: "Revolut Settled >= €1,950 EUR + Private Recipient Hash",
      lockDurationMinutes: 30,
      lockExpiresAt: null,
      status: "OPEN",
      createdAt: baseTs - 1600000,
      updatedAt: baseTs - 1600000,
      note: "Instant Euro Revolut corridor. Zero platform fee and deterministic Base Sepolia vault verification.",
      timeline: [
        {
          id: "EV1002A",
          type: "CREATED",
          title: "Escrow Vault Funded",
          detail: "Seller locked 0.65 ETH for Revolut EUR settlement.",
          actor: "Vela Treasury",
          timestamp: baseTs - 1600000,
        },
      ],
      settlement: null,
    },
    {
      id: "PL1003",
      numericId: 1003,
      sellerAddress: normAddr("0x6A30c812F4d92E1038b74021c9A0812d4E19F880"),
      sellerName: "Harbor Desk",
      buyerAddress: null,
      buyerName: null,
      cryptoAsset: "USDT",
      cryptoAmount: 800,
      fiatCurrency: "USD",
      fiatAmount: 800,
      unitRate: 1.0,
      rail: "paypal",
      railLabel: "PayPal",
      maskedPayTag: "ha***@paypal.example",
      recipientTagHash: tag3,
      templateId: "",
      fieldKey: "captureAmount",
      conditionDisplay: "PayPal Capture >= $800 USD + Private Recipient Hash",
      lockDurationMinutes: 45,
      lockExpiresAt: null,
      status: "OPEN",
      createdAt: baseTs - 2200000,
      updatedAt: baseTs - 2200000,
      note: "Send exact USD via PayPal Friends or Verified Capture and generate a Primus receipt proof to unlock USDT.",
      timeline: [
        {
          id: "EV1003A",
          type: "CREATED",
          title: "Escrow Vault Funded",
          detail: "Seller locked 800 USDT for PayPal USD settlement.",
          actor: "Harbor Desk",
          timestamp: baseTs - 2200000,
        },
      ],
      settlement: null,
    },
    {
      id: "PL1004",
      numericId: 1004,
      sellerAddress: normAddr("0x41D8e20A9c71F30482a9E71bc4091d83C20b6119"),
      sellerName: "Cedar Liquidity",
      buyerAddress: normAddr("0x71C7656EC7ab88b098defB751B7401B5f6d8976F"),
      buyerName: "Desk Reviewer",
      cryptoAsset: "USDC",
      cryptoAmount: 2500,
      fiatCurrency: "USD",
      fiatAmount: 2500,
      unitRate: 1.0,
      rail: "binancepay",
      railLabel: "Binance Pay",
      maskedPayTag: "ced***21",
      recipientTagHash: tag4,
      templateId: "369e1db8-47c9-4dc6-85b5-037cd02d3383",
      fieldKey: "orderAmount",
      conditionDisplay: "Binance Pay >= $2,500 USD + Private Recipient Hash",
      lockDurationMinutes: 30,
      lockExpiresAt: Date.now() + 28 * 60 * 1000,
      status: "LOCKED",
      createdAt: baseTs - 2800000,
      updatedAt: baseTs - 300000,
      note: "Active locked order ready for buyer Primus zkTLS proof submission and instant USDC release.",
      timeline: [
        {
          id: "EV1004A",
          type: "CREATED",
          title: "Escrow Vault Funded",
          detail: "Seller locked 2,500 USDC for Binance Pay USD settlement.",
          actor: "Cedar Liquidity",
          timestamp: baseTs - 2800000,
        },
        {
          id: "EV1004B",
          type: "LOCKED",
          title: "Escrow Locked by Buyer",
          detail: "Buyer reserved 2,500 USDC for a 30 minute payment window.",
          actor: "Desk Reviewer",
          timestamp: baseTs - 300000,
        },
      ],
      settlement: null,
    },
    {
      id: "PL1005",
      numericId: 1005,
      sellerAddress: baseReceipt5.sellerAddress,
      sellerName: "Alder Capital",
      buyerAddress: baseReceipt5.buyerAddress,
      buyerName: "Kira Desk",
      cryptoAsset: "USDC",
      cryptoAmount: 3400,
      fiatCurrency: "USD",
      fiatAmount: 3400,
      unitRate: 1.0,
      rail: "wise",
      railLabel: "Wise",
      maskedPayTag: "al***@wise.example",
      recipientTagHash: tag5,
      templateId: "",
      fieldKey: "transferAmount",
      conditionDisplay: "Wise Amount >= $3,400 USD + Private Recipient Hash",
      lockDurationMinutes: 30,
      lockExpiresAt: baseTs - 3000000,
      status: "RELEASED",
      createdAt: baseTs - 4100000,
      updatedAt: baseTs - 3380000,
      note: "Completed institutional USDC settlement verified with cryptographic payment nullifier.",
      timeline: [
        {
          id: "EV1005A",
          type: "CREATED",
          title: "Escrow Vault Funded",
          detail: "Seller locked 3,400 USDC for Wise USD settlement.",
          actor: "Alder Capital",
          timestamp: baseTs - 4100000,
        },
        {
          id: "EV1005B",
          type: "LOCKED",
          title: "Escrow Locked by Buyer",
          detail: "Kira Desk locked 3,400 USDC.",
          actor: "Kira Desk",
          timestamp: baseTs - 3600000,
        },
        {
          id: "EV1005C",
          type: "RELEASED",
          title: "zkTLS Proof Verified and Released",
          detail: "3,400 USDC released automatically after Wise receipt verification.",
          actor: "PeerLatch Verifier",
          timestamp: baseTs - 3380000,
        },
      ],
      settlement: {
        ...baseReceipt5,
        receiptToken: signSettlementReceipt(baseReceipt5),
      },
    },
    {
      id: "PL1006",
      numericId: 1006,
      sellerAddress: baseReceipt6.sellerAddress,
      sellerName: "Pine OTC",
      buyerAddress: baseReceipt6.buyerAddress,
      buyerName: "Nadia Builds",
      cryptoAsset: "ETH",
      cryptoAmount: 1.2,
      fiatCurrency: "USD",
      fiatAmount: 3960,
      unitRate: 3300,
      rail: "revolut",
      railLabel: "Revolut",
      maskedPayTag: "@pi***tc",
      recipientTagHash: tag6,
      templateId: "",
      fieldKey: "settledAmount",
      conditionDisplay: "Revolut Settled >= $3,960 USD + Private Recipient Hash",
      lockDurationMinutes: 30,
      lockExpiresAt: baseTs - 6800000,
      status: "RELEASED",
      createdAt: baseTs - 8100000,
      updatedAt: baseTs - 7170000,
      note: "Completed ETH Revolut trade verified with zero dispute intervention.",
      timeline: [
        {
          id: "EV1006A",
          type: "CREATED",
          title: "Escrow Vault Funded",
          detail: "Seller locked 1.2 ETH for Revolut USD settlement.",
          actor: "Pine OTC",
          timestamp: baseTs - 8100000,
        },
        {
          id: "EV1006B",
          type: "LOCKED",
          title: "Escrow Locked by Buyer",
          detail: "Nadia Builds locked 1.2 ETH.",
          actor: "Nadia Builds",
          timestamp: baseTs - 7500000,
        },
        {
          id: "EV1006C",
          type: "RELEASED",
          title: "zkTLS Proof Verified and Released",
          detail: "1.2 ETH released automatically after Revolut receipt verification.",
          actor: "PeerLatch Verifier",
          timestamp: baseTs - 7170000,
        },
      ],
      settlement: {
        ...baseReceipt6,
        receiptToken: signSettlementReceipt(baseReceipt6),
      },
    },
  ];

  return {
    orders,
    usedNullifiers: [null5, null6],
    nextNumericId: 1007,
  };
}

let stateCache: PersistedState | null = null;
let stateMtime = 0;

function ensureLoaded(): PersistedState {
  try {
    if (fs.existsSync(STATE_FILE)) {
      const mtime = fs.statSync(STATE_FILE).mtimeMs;
      if (!stateCache || mtime > stateMtime) {
        const parsed = JSON.parse(
          fs.readFileSync(STATE_FILE, "utf8")
        ) as PersistedState;
        if (Array.isArray(parsed.orders) && Array.isArray(parsed.usedNullifiers)) {
          stateCache = parsed;
          stateMtime = mtime;
          return stateCache;
        }
      }
    }
  } catch {
    // Fallback to clean memory seed on read only FS
  }
  if (stateCache) return stateCache;
  stateCache = makeSeedState();
  return stateCache;
}

function persistState(): void {
  if (!stateCache) return;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(STATE_FILE, JSON.stringify(stateCache, null, 2), "utf8");
    stateMtime = fs.statSync(STATE_FILE).mtimeMs;
  } catch {
    // Serverless read only fallback
  }
}

export function listOrders() {
  const st = ensureLoaded();
  const now = Date.now();
  let mutated = false;

  for (const ord of st.orders) {
    if (ord.status === "LOCKED" && ord.lockExpiresAt && now > ord.lockExpiresAt) {
      ord.status = "OPEN";
      ord.buyerAddress = null;
      ord.buyerName = null;
      ord.lockExpiresAt = null;
      ord.updatedAt = now;
      ord.timeline.push({
        id: `EV${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
        type: "UNLOCKED",
        title: "Lock Window Expired",
        detail: "Order automatically reopened for new buyers.",
        actor: "PeerLatch Timer",
        timestamp: now,
      });
      mutated = true;
    }
  }
  if (mutated) persistState();

  return st.orders;
}

export function getDeskMetrics() {
  const orders = listOrders();
  const st = ensureLoaded();
  const openCount = orders.filter((o) => o.status === "OPEN").length;
  const lockedCount = orders.filter((o) => o.status === "LOCKED").length;
  const releasedCount = orders.filter((o) => o.status === "RELEASED").length;
  const totalVolumeFiat = orders.reduce((acc, o) => acc + o.fiatAmount, 0);
  const settledVolumeFiat = orders
    .filter((o) => o.status === "RELEASED")
    .reduce((acc, o) => acc + o.fiatAmount, 0);

  return {
    totalOrders: orders.length,
    openCount,
    lockedCount,
    releasedCount,
    totalVolumeFiat,
    settledVolumeFiat,
    uniqueNullifiers: st.usedNullifiers.length,
  };
}

export function getOrderById(id: string): EscrowOrder | null {
  const orders = listOrders();
  return orders.find((o) => o.id.toUpperCase() === id.toUpperCase()) ?? null;
}

export function createEscrowOrder(input: {
  sellerAddress: string;
  sellerName: string;
  cryptoAsset: CryptoAsset;
  cryptoAmount: number;
  fiatCurrency: FiatCurrency;
  fiatAmount: number;
  rail: PaymentRail;
  rawPayTag: string;
  lockDurationMinutes: number;
  templateId?: string;
  note?: string;
}): EscrowOrder {
  const st = ensureLoaded();
  const numericId = st.nextNumericId++;
  const id = `PL${numericId}`;
  const railMeta = RAIL_CONFIG[input.rail];
  const recipientTagHash = hashRecipientTag(input.rail, input.rawPayTag);
  const sellerAddress = normAddr(input.sellerAddress);
  const now = Date.now();
  const unitRate = Number((input.fiatAmount / input.cryptoAmount).toFixed(4));
  const sym = input.fiatCurrency === "EUR" ? "€" : input.fiatCurrency === "GBP" ? "£" : "$";

  const created: EscrowOrder = {
    id,
    numericId,
    sellerAddress,
    sellerName: input.sellerName.trim() || "Verified Liquidity Seller",
    buyerAddress: null,
    buyerName: null,
    cryptoAsset: input.cryptoAsset,
    cryptoAmount: input.cryptoAmount,
    fiatCurrency: input.fiatCurrency,
    fiatAmount: input.fiatAmount,
    unitRate,
    rail: input.rail,
    railLabel: railMeta.label,
    maskedPayTag: maskPayTag(input.rawPayTag),
    recipientTagHash,
    templateId: (input.templateId || railMeta.defaultTemplateId).trim(),
    fieldKey: railMeta.fieldKey,
    conditionDisplay: `${railMeta.label} Amount >= ${sym}${input.fiatAmount.toLocaleString("en-US")} ${input.fiatCurrency} + Private Recipient Hash`,
    lockDurationMinutes: input.lockDurationMinutes,
    lockExpiresAt: null,
    status: "OPEN",
    createdAt: now,
    updatedAt: now,
    note:
      input.note?.trim() ||
      `Send exact ${input.fiatCurrency} via ${railMeta.label} and verify your transfer receipt with Primus zkTLS to unlock crypto immediately.`,
    timeline: [
      {
        id: `EV${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
        type: "CREATED",
        title: "Escrow Vault Funded",
        detail: `Seller locked ${input.cryptoAmount} ${input.cryptoAsset} for ${railMeta.label} ${input.fiatCurrency} settlement.`,
        actor: input.sellerName.trim() || "Verified Seller",
        timestamp: now,
      },
    ],
    settlement: null,
  };

  st.orders.unshift(created);
  persistState();
  return created;
}

export function lockOrder(params: {
  id: string;
  buyerAddress: string;
  buyerName: string;
}): { ok: true; order: EscrowOrder } | { ok: false; status: number; code: string; error: string } {
  const order = getOrderById(params.id);
  if (!order) {
    return { ok: false, status: 404, code: "ORDER_NOT_FOUND", error: "Escrow order not found." };
  }
  if (order.status !== "OPEN") {
    return {
      ok: false,
      status: 409,
      code: "ORDER_NOT_OPEN",
      error: `This order is currently ${order.status} and cannot be locked.`,
    };
  }
  const normalizedBuyer = normAddr(params.buyerAddress);
  if (normalizedBuyer.toLowerCase() === order.sellerAddress.toLowerCase()) {
    return {
      ok: false,
      status: 400,
      code: "SELLER_CANNOT_BUY",
      error: "Seller wallet cannot lock its own escrow order. Use a distinct buyer address.",
    };
  }

  const now = Date.now();
  order.buyerAddress = normalizedBuyer;
  order.buyerName = params.buyerName.trim() || "Verified Buyer";
  order.lockExpiresAt = now + order.lockDurationMinutes * 60 * 1000;
  order.status = "LOCKED";
  order.updatedAt = now;
  order.timeline.push({
    id: `EV${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
    type: "LOCKED",
    title: "Escrow Locked by Buyer",
    detail: `${order.buyerName} locked ${order.cryptoAmount} ${order.cryptoAsset} for ${order.lockDurationMinutes} minutes.`,
    actor: order.buyerName,
    timestamp: now,
  });

  persistState();
  return { ok: true, order };
}

export function unlockOrder(params: {
  id: string;
  actorName: string;
}): { ok: true; order: EscrowOrder } | { ok: false; status: number; code: string; error: string } {
  const order = getOrderById(params.id);
  if (!order) {
    return { ok: false, status: 404, code: "ORDER_NOT_FOUND", error: "Escrow order not found." };
  }
  if (order.status !== "LOCKED") {
    return {
      ok: false,
      status: 409,
      code: "ORDER_NOT_LOCKED",
      error: "Only currently locked escrow orders can be released back to open status.",
    };
  }

  const now = Date.now();
  order.status = "OPEN";
  order.buyerAddress = null;
  order.buyerName = null;
  order.lockExpiresAt = null;
  order.updatedAt = now;
  order.timeline.push({
    id: `EV${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
    type: "UNLOCKED",
    title: "Escrow Lock Released",
    detail: "Order returned to OPEN orderbook for another buyer.",
    actor: params.actorName.trim() || "Escrow Participant",
    timestamp: now,
  });

  persistState();
  return { ok: true, order };
}

export function hasUsedNullifier(nullifier: string): boolean {
  const st = ensureLoaded();
  return st.usedNullifiers.some((n) => n.toLowerCase() === nullifier.toLowerCase());
}

export function finalizeOrderRelease(params: {
  id: string;
  receipt: SettlementReceipt;
}): EscrowOrder | null {
  const st = ensureLoaded();
  const order = getOrderById(params.id);
  if (!order) return null;

  const now = Date.now();
  order.status = "RELEASED";
  order.settlement = params.receipt;
  order.updatedAt = now;
  order.timeline.push({
    id: `EV${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
    type: "RELEASED",
    title: "zkTLS Receipt Verified and Crypto Released",
    detail: `${order.cryptoAmount} ${order.cryptoAsset} released to ${order.buyerName || "Buyer"} with nullifier ${params.receipt.paymentNullifier.slice(0, 12)}...`,
    actor: "PeerLatch Verifier",
    timestamp: now,
  });

  st.usedNullifiers.unshift(params.receipt.paymentNullifier);
  persistState();
  return order;
}

export function listNullifiers(): string[] {
  return ensureLoaded().usedNullifiers;
}
