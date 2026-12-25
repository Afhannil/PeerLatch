export type PaymentRail = "wise" | "revolut" | "paypal" | "binancepay";
export type CryptoAsset = "USDC" | "USDT" | "ETH";
export type FiatCurrency = "USD" | "EUR" | "GBP";
export type EscrowStatus = "OPEN" | "LOCKED" | "RELEASED" | "CANCELED";

export interface PrimusAttestationRequest {
  url: string;
  header: string;
  method: string;
  body: string;
}

export interface PrimusResponseResolve {
  keyName: string;
  parseType: string;
  parsePath: string;
}

export interface PrimusAttestor {
  attestorAddr: string;
  url: string;
}

export interface PrimusAttestation {
  recipient: string;
  request: PrimusAttestationRequest;
  reponseResolve: PrimusResponseResolve[];
  data: string;
  attConditions: string;
  timestamp: number;
  additionParams: string;
  attestors: PrimusAttestor[];
  signatures: string[];
}

export interface EscrowTimelineEvent {
  id: string;
  type: "CREATED" | "LOCKED" | "UNLOCKED" | "PROOF_VERIFIED" | "RELEASED" | "CANCELED";
  title: string;
  detail: string;
  actor: string;
  timestamp: number;
}

export interface SettlementReceipt {
  receiptId: string;
  orderId: string;
  paymentNullifier: string;
  paymentRefMasked: string;
  verifiedFiatAmount: number;
  fiatCurrency: FiatCurrency;
  mode: "live" | "simulation";
  signatureVerified: boolean;
  attestorAddress: string;
  buyerAddress: string;
  sellerAddress: string;
  cryptoAsset: CryptoAsset;
  cryptoAmount: number;
  conditionSummary: string;
  receiptToken: string;
  attestedAt: number;
  settledAt: number;
  attestation?: PrimusAttestation;
}

export interface EscrowOrder {
  id: string;
  numericId: number;
  sellerAddress: string;
  sellerName: string;
  buyerAddress: string | null;
  buyerName: string | null;
  cryptoAsset: CryptoAsset;
  cryptoAmount: number;
  fiatCurrency: FiatCurrency;
  fiatAmount: number;
  unitRate: number;
  rail: PaymentRail;
  railLabel: string;
  maskedPayTag: string;
  recipientTagHash: string;
  templateId: string;
  fieldKey: string;
  conditionDisplay: string;
  lockDurationMinutes: number;
  lockExpiresAt: number | null;
  status: EscrowStatus;
  createdAt: number;
  updatedAt: number;
  note: string;
  timeline: EscrowTimelineEvent[];
  settlement: SettlementReceipt | null;
}
