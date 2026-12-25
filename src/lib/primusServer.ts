import { Wallet, getAddress, keccak256, recoverAddress, solidityPacked } from "ethers";
import type {
  PrimusAttestation,
  PrimusAttestationRequest,
  PrimusResponseResolve,
} from "./types";

export const PRIMUS_PRODUCTION_ATTESTOR =
  "0x5Ed3176045F68617B0958a61ac1868875C98C14d";

export function normalizeHexPrivateKey(raw: string): string {
  const trimmed = raw.trim();
  if (/^0x[a-fA-F0-9]{1,63}$/.test(trimmed)) {
    return `0x${trimmed.slice(2).padStart(64, "0")}`;
  }
  if (/^[a-fA-F0-9]{1,64}$/.test(trimmed)) {
    return `0x${trimmed.padStart(64, "0")}`;
  }
  return trimmed;
}

export async function signPrimusRequest(
  signParams: string,
  rawAppSecret: string
): Promise<string> {
  const appSecret = normalizeHexPrivateKey(rawAppSecret);
  const wallet = new Wallet(appSecret);
  const messageHash = keccak256(new TextEncoder().encode(signParams));
  const appSignature = await wallet.signMessage(messageHash);

  return JSON.stringify({
    attRequest: JSON.parse(signParams),
    appSignature,
  });
}

export function encodePrimusRequest(request: PrimusAttestationRequest): string {
  const packed = solidityPacked(
    ["string", "string", "string", "string"],
    [
      request.url || "",
      request.header || "",
      request.method || "",
      request.body || "",
    ]
  );
  return keccak256(packed);
}

export function encodePrimusResponse(
  responseResolve: PrimusResponseResolve[]
): string {
  let encoded = "0x";
  for (const item of responseResolve || []) {
    encoded = solidityPacked(
      ["bytes", "string", "string", "string"],
      [encoded, item.keyName || "", item.parseType || "", item.parsePath || ""]
    );
  }
  return keccak256(encoded);
}

export function encodePrimusAttestation(att: PrimusAttestation): string {
  const packed = solidityPacked(
    ["address", "bytes32", "bytes32", "string", "string", "uint64", "string"],
    [
      getAddress(att.recipient.toLowerCase()),
      encodePrimusRequest(att.request),
      encodePrimusResponse(att.reponseResolve),
      att.data || "",
      att.attConditions || "",
      att.timestamp,
      att.additionParams || "",
    ]
  );
  return keccak256(packed);
}

export function verifyPrimusAttestationSignature(
  attestation: PrimusAttestation,
  expectedAttestor: string = PRIMUS_PRODUCTION_ATTESTOR
): { valid: boolean; recoveredAddress: string | null } {
  try {
    const sig = attestation.signatures?.[0];
    if (!sig) return { valid: false, recoveredAddress: null };
    const digest = encodePrimusAttestation(attestation);
    const recovered = recoverAddress(digest, sig);
    return {
      valid: recovered.toLowerCase() === expectedAttestor.toLowerCase(),
      recoveredAddress: recovered,
    };
  } catch {
    return { valid: false, recoveredAddress: null };
  }
}
