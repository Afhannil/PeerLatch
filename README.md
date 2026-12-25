# PeerLatch

Trustless peer to peer crypto escrow and off chain fiat settlement protocol built on Primus zkTLS.

## What PeerLatch Solves

Peer to peer crypto exchanges today depend on centralized custodians, manual screenshot uploads, and slow human dispute teams. Buyers risk frozen funds while sellers risk chargebacks or forged bank transfer screenshots.

PeerLatch replaces manual moderators with cryptographic proof verification. Sellers fund an escrow offer in USDC, USDT, or ETH with a privately hashed Wise, Revolut, PayPal, or Binance Pay tag. Buyers lock the rate for a fixed countdown window, send the fiat transfer off chain, and generate a Primus zkTLS receipt proof directly inside their browser. Once verified against the Primus attestor signature and payment nullifier registry, crypto unlocks automatically.

## Core Technical Capabilities

1. Complete Escrow Lifecycle Engine (`src/lib/escrowStore.ts`): Manages `OPEN`, `LOCKED`, `RELEASED`, and expired lock state transitions with seller self lock blocking (`400`) and atomic lock expiry recovery.
2. Serverless Safe Primus Request Signing (`src/lib/primusServer.ts` and `/api/primus/sign`): Uses pure `ethers` v6 signing matched bit for bit to `@primuslabs/zktls-js-sdk` while keeping `PRIMUS_APP_SECRET` exclusively on server memory.
3. Payment Nullifier Replay Shield (`/api/orders/[id]/release`): Computes a deterministic `keccak256` nullifier from the rail, payment reference, verified fiat amount, and seller recipient hash so no off chain payment receipt can ever settle two escrow orders (`409 NULLIFIER_USED`).
4. Cryptographic Verification Gates: Enforces buyer wallet match (`403`), Primus production attestor ECDSA recovery (`422` on forgery), minimum payment amount verification (`422` on underpayment), 15 minute attestation freshness, and HMAC signed settlement receipts.
5. Non Custodial Smart Vault (`contracts/EscrowLatchVault.sol`): Imports `@primuslabs/zktls-contracts/src/IPrimusZKTLS.sol` for Base Sepolia and Base Mainnet settlement with live triple `ethers` v6 calldata encoders (`createEscrowOrder`, `lockEscrowOrder`, `releaseWithProof`).

## Local Setup

1. Install dependencies:

```bash
npm install
```

2. Add your Primus Developer Hub credentials to `.env.local`:

```env
PRIMUS_APP_ID=your_app_id
NEXT_PUBLIC_PRIMUS_APP_ID=your_app_id
PRIMUS_APP_SECRET=your_app_secret
```

3. Start the local server:

```bash
npm run dev
```

4. Visit `http://localhost:3000`.
