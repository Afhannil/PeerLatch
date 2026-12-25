import { Interface, getAddress, id as keccakId, parseUnits } from "ethers";
import type { CryptoAsset, PrimusAttestation } from "./types";

export const BASE_NETWORKS = {
  baseSepolia: {
    name: "Base Sepolia",
    chainId: 84532,
    primusVerifierAddress: "0x1Ad7fD53206fDc3979C672C0466A1c48AF47B431",
    usdcAddress: "0x036CbD53842c5426634e7929541eC2318f3dCF7e",
    explorerBase: "https://sepolia.basescan.org",
  },
  baseMainnet: {
    name: "Base Mainnet",
    chainId: 8453,
    primusVerifierAddress: "0xCE7cefB3B5A7eB44B59F60327A53c9Ce53B0afdE",
    usdcAddress: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
    explorerBase: "https://basescan.org",
  },
} as const;

export const ASSET_DECIMALS: Record<CryptoAsset, number> = {
  USDC: 6,
  USDT: 6,
  ETH: 18,
};

export const ESCROW_VAULT_ABI = [
  {
    type: "function",
    name: "createEscrowOrder",
    stateMutability: "nonpayable",
    inputs: [
      { name: "token", type: "address" },
      { name: "tokenAmount", type: "uint256" },
      { name: "fiatCentsRequired", type: "uint256" },
      { name: "railHash", type: "bytes32" },
      { name: "recipientTagHash", type: "bytes32" },
      { name: "lockDurationSec", type: "uint64" },
    ],
    outputs: [{ name: "orderId", type: "uint256" }],
  },
  {
    type: "function",
    name: "lockEscrowOrder",
    stateMutability: "nonpayable",
    inputs: [{ name: "orderId", type: "uint256" }],
    outputs: [],
  },
  {
    type: "function",
    name: "releaseWithProof",
    stateMutability: "nonpayable",
    inputs: [
      { name: "orderId", type: "uint256" },
      { name: "paymentNullifier", type: "bytes32" },
      {
        name: "attestation",
        type: "tuple",
        components: [
          { name: "recipient", type: "address" },
          {
            name: "request",
            type: "tuple",
            components: [
              { name: "url", type: "string" },
              { name: "header", type: "string" },
              { name: "method", type: "string" },
              { name: "body", type: "string" },
            ],
          },
          {
            name: "reponseResolve",
            type: "tuple[]",
            components: [
              { name: "keyName", type: "string" },
              { name: "parseType", type: "string" },
              { name: "parsePath", type: "string" },
            ],
          },
          { name: "data", type: "string" },
          { name: "attConditions", type: "string" },
          { name: "timestamp", type: "uint64" },
          { name: "additionParams", type: "string" },
          {
            name: "attestors",
            type: "tuple[]",
            components: [
              { name: "attestorAddr", type: "address" },
              { name: "url", type: "string" },
            ],
          },
          { name: "signatures", type: "bytes[]" },
        ],
      },
    ],
    outputs: [{ name: "settledNullifier", type: "bytes32" }],
  },
] as const;

export function encodeCreateOrderCalldata(params: {
  tokenAddress: string;
  cryptoAsset: CryptoAsset;
  cryptoAmount: number;
  fiatAmount: number;
  rail: string;
  recipientTagHash: string;
  lockDurationMinutes: number;
}): string {
  const iface = new Interface(ESCROW_VAULT_ABI);
  const decimals = ASSET_DECIMALS[params.cryptoAsset];
  const tokenUnits = parseUnits(String(params.cryptoAmount), decimals);
  const fiatCents = BigInt(Math.round(params.fiatAmount * 100));

  return iface.encodeFunctionData("createEscrowOrder", [
    getAddress(params.tokenAddress.toLowerCase()),
    tokenUnits,
    fiatCents,
    keccakId(params.rail),
    params.recipientTagHash,
    BigInt(params.lockDurationMinutes * 60),
  ]);
}

export function encodeLockOrderCalldata(numericOrderId: number): string {
  const iface = new Interface(ESCROW_VAULT_ABI);
  return iface.encodeFunctionData("lockEscrowOrder", [BigInt(numericOrderId)]);
}

export function encodeReleaseWithProofCalldata(params: {
  numericOrderId: number;
  paymentNullifier: string;
  attestation: PrimusAttestation;
}): string {
  const iface = new Interface(ESCROW_VAULT_ABI);
  return iface.encodeFunctionData("releaseWithProof", [
    BigInt(params.numericOrderId),
    params.paymentNullifier,
    {
      recipient: getAddress(params.attestation.recipient.toLowerCase()),
      request: {
        url: params.attestation.request.url || "",
        header: params.attestation.request.header || "",
        method: params.attestation.request.method || "GET",
        body: params.attestation.request.body || "",
      },
      reponseResolve: (params.attestation.reponseResolve || []).map((r) => ({
        keyName: r.keyName || "",
        parseType: r.parseType || "",
        parsePath: r.parsePath || "",
      })),
      data: params.attestation.data || "{}",
      attConditions: params.attestation.attConditions || "[]",
      timestamp: BigInt(params.attestation.timestamp || 1766500000000),
      additionParams: params.attestation.additionParams || "{}",
      attestors: (params.attestation.attestors || []).map((a) => ({
        attestorAddr: getAddress(a.attestorAddr.toLowerCase()),
        url: a.url || "",
      })),
      signatures: params.attestation.signatures || [],
    },
  ]);
}

export const VAULT_SOLIDITY_SOURCE = `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import { IPrimusZKTLS, Attestation } from "@primuslabs/zktls-contracts/src/IPrimusZKTLS.sol";

interface IERC20Minimal {
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
    function transfer(address to, uint256 amount) external returns (bool);
}

contract EscrowLatchVault {
    enum OrderStatus { OPEN, LOCKED, RELEASED, CANCELED }

    struct EscrowOrder {
        address seller;
        address buyer;
        address token;
        uint256 tokenAmount;
        uint256 fiatCentsRequired;
        bytes32 railHash;
        bytes32 recipientTagHash;
        uint64 lockDurationSec;
        uint64 lockExpiresAt;
        OrderStatus status;
    }

    address public immutable primusVerifier;
    uint64 public constant MAX_ATTESTATION_AGE = 15 minutes;
    uint256 public nextOrderId = 1;

    mapping(uint256 => EscrowOrder) public orders;
    mapping(bytes32 => bool) public usedPaymentNullifiers;

    event EscrowOrderCreated(uint256 indexed orderId, address indexed seller, address indexed token, uint256 tokenAmount, uint256 fiatCentsRequired, bytes32 railHash, bytes32 recipientTagHash);
    event EscrowOrderLocked(uint256 indexed orderId, address indexed buyer, uint64 lockExpiresAt);
    event EscrowOrderSettled(uint256 indexed orderId, address indexed seller, address indexed buyer, uint256 tokenAmount, bytes32 paymentNullifier);

    constructor(address _primusVerifier) {
        require(_primusVerifier != address(0), "ZeroVerifier");
        primusVerifier = _primusVerifier;
    }

    function createEscrowOrder(
        address token,
        uint256 tokenAmount,
        uint256 fiatCentsRequired,
        bytes32 railHash,
        bytes32 recipientTagHash,
        uint64 lockDurationSec
    ) external returns (uint256 orderId) {
        require(token != address(0) && tokenAmount > 0 && fiatCentsRequired > 0, "InvalidOrder");
        require(lockDurationSec >= 10 minutes && lockDurationSec <= 2 hours, "InvalidLockWindow");
        require(IERC20Minimal(token).transferFrom(msg.sender, address(this), tokenAmount), "DepositFailed");

        orderId = nextOrderId++;
        orders[orderId] = EscrowOrder(
            msg.sender, address(0), token, tokenAmount,
            fiatCentsRequired, railHash, recipientTagHash,
            lockDurationSec, 0, OrderStatus.OPEN
        );

        emit EscrowOrderCreated(orderId, msg.sender, token, tokenAmount, fiatCentsRequired, railHash, recipientTagHash);
    }

    function lockEscrowOrder(uint256 orderId) external {
        EscrowOrder storage order = orders[orderId];
        require(order.seller != address(0) && order.seller != msg.sender, "InvalidLock");
        if (order.status == OrderStatus.LOCKED && block.timestamp > order.lockExpiresAt) {
            order.status = OrderStatus.OPEN;
            order.buyer = address(0);
        }
        require(order.status == OrderStatus.OPEN, "OrderNotOpen");
        order.buyer = msg.sender;
        order.lockExpiresAt = uint64(block.timestamp) + order.lockDurationSec;
        order.status = OrderStatus.LOCKED;
        emit EscrowOrderLocked(orderId, msg.sender, order.lockExpiresAt);
    }

    function releaseWithProof(
        uint256 orderId,
        bytes32 paymentNullifier,
        Attestation calldata attestation
    ) external returns (bytes32 settledNullifier) {
        EscrowOrder storage order = orders[orderId];
        require(order.status == OrderStatus.LOCKED, "OrderNotLocked");
        require(block.timestamp <= order.lockExpiresAt, "LockWindowExpired");
        require(attestation.recipient == order.buyer && msg.sender == order.buyer, "BuyerMismatch");
        require(paymentNullifier != bytes32(0) && !usedPaymentNullifiers[paymentNullifier], "PaymentAlreadyUsed");
        require(uint64(attestation.timestamp / 1000) + MAX_ATTESTATION_AGE >= block.timestamp, "AttestationExpired");

        IPrimusZKTLS(primusVerifier).verifyAttestation(attestation);

        bytes32 attestationNullifier = keccak256(abi.encode(paymentNullifier, attestation.recipient, attestation.request.url, attestation.data, attestation.timestamp));
        require(!usedPaymentNullifiers[attestationNullifier], "AttestationReplayed");

        usedPaymentNullifiers[paymentNullifier] = true;
        usedPaymentNullifiers[attestationNullifier] = true;
        order.status = OrderStatus.RELEASED;

        require(IERC20Minimal(order.token).transfer(order.buyer, order.tokenAmount), "PayoutFailed");
        emit EscrowOrderSettled(orderId, order.seller, order.buyer, order.tokenAmount, paymentNullifier);
        return paymentNullifier;
    }
}`;
