import React from "react";
import type { CryptoAsset, PaymentRail } from "@/lib/types";

export function RailLogo({
  rail,
  size = 20,
  surface = "light",
}: {
  rail: PaymentRail;
  size?: number;
  surface?: "light" | "dark";
}) {
  const srcMap: Record<PaymentRail, { light: string; dark: string; alt: string }> = {
    wise: {
      light: "/images/rails/wise.svg",
      dark: "/images/rails/wise-lime.svg",
      alt: "Wise",
    },
    revolut: {
      light: "/images/rails/revolut.svg",
      dark: "/images/rails/revolut-white.svg",
      alt: "Revolut",
    },
    paypal: {
      light: "/images/rails/paypal.svg",
      dark: "/images/rails/paypal.svg",
      alt: "PayPal",
    },
    binancepay: {
      light: "/images/rails/binance.svg",
      dark: "/images/rails/binance.svg",
      alt: "Binance Pay",
    },
  };

  const item = srcMap[rail];
  const src = surface === "dark" ? item.dark : item.light;

  return (
    <img
      src={src}
      alt={item.alt}
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className="shrink-0 object-contain"
    />
  );
}

export function TokenLogo({
  asset,
  size = 20,
}: {
  asset: CryptoAsset;
  size?: number;
}) {
  const srcMap: Record<CryptoAsset, { src: string; alt: string }> = {
    USDC: { src: "/images/tokens/usdc.svg", alt: "USDC" },
    USDT: { src: "/images/tokens/usdt.svg", alt: "USDT" },
    ETH: { src: "/images/tokens/eth.svg", alt: "Ethereum" },
  };

  const item = srcMap[asset];

  return (
    <img
      src={item.src}
      alt={item.alt}
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className="shrink-0 rounded-full object-contain"
    />
  );
}

export function BaseLogo({ size = 18 }: { size?: number }) {
  return (
    <img
      src="/images/tokens/base.png"
      alt="Base"
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className="shrink-0 rounded-full object-contain"
    />
  );
}

export type WalletBrandId = "metamask" | "rabby" | "okx" | "coinbase";

export function WalletLogo({
  brand,
  size = 28,
}: {
  brand: WalletBrandId;
  size?: number;
}) {
  const meta: Record<WalletBrandId, { src: string; alt: string; frame: string }> = {
    metamask: {
      src: "/images/wallets/metamask.svg",
      alt: "MetaMask",
      frame: "bg-white border-[#E2E8F0]",
    },
    rabby: {
      src: "/images/wallets/rabby.svg",
      alt: "Rabby Wallet",
      frame: "bg-white border-[#E2E8F0]",
    },
    okx: {
      src: "/images/wallets/okx.svg",
      alt: "OKX Wallet",
      frame: "bg-black border-[#1E293B]",
    },
    coinbase: {
      src: "/images/wallets/coinbase.svg",
      alt: "Coinbase Wallet",
      frame: "bg-[#0052FF] border-[#0052FF]",
    },
  };

  const item = meta[brand];
  const flush = brand === "okx" || brand === "coinbase";

  return (
    <span
      className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border overflow-hidden ${item.frame} ${
        flush ? "p-0" : "p-1.5"
      }`}
    >
      <img
        src={item.src}
        alt={item.alt}
        width={flush ? 40 : size}
        height={flush ? 40 : size}
        className={flush ? "h-full w-full object-cover" : "h-full w-full object-contain"}
      />
    </span>
  );
}
