"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Check,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  Wallet,
} from "lucide-react";
import { PeerLatchLogo } from "@/components/PeerLatchLogo";
import { WalletLogo, type WalletBrandId } from "@/components/BrandMarks";
import { useDeskSession } from "@/components/DeskSessionProvider";

type Tab = "wallet" | "address" | "email";

interface Eip1193Provider {
  isMetaMask?: boolean;
  isRabby?: boolean;
  isCoinbaseWallet?: boolean;
  isOkxWallet?: boolean;
  request: (args: { method: string }) => Promise<string[]>;
}

interface Eip6963Detail {
  info: { uuid: string; name: string; rdns: string };
  provider: Eip1193Provider;
}

const SAMPLE_DESK_ADDR = "0x71C7656EC7ab88b098defB751B7401B5f6d8976F";

const WALLETS: Array<{ id: WalletBrandId; name: string; label: string; rdns: string }> = [
  { id: "metamask", name: "MetaMask", label: "Popular", rdns: "io.metamask" },
  { id: "rabby", name: "Rabby Wallet", label: "DeFi", rdns: "io.rabby" },
  { id: "okx", name: "OKX Wallet", label: "Exchange", rdns: "com.okex.wallet" },
  { id: "coinbase", name: "Coinbase", label: "Smart", rdns: "com.coinbase.wallet" },
];

export default function LoginPage() {
  const router = useRouter();
  const { session, signIn, signOut } = useDeskSession();

  const [tab, setTab] = useState<Tab>("wallet");
  const [nameInput, setNameInput] = useState("");
  const [addrInput, setAddrInput] = useState("");
  const [emailInput, setEmailInput] = useState("");
  const [busy, setBusy] = useState<WalletBrandId | null>(null);
  const [providers, setProviders] = useState<Eip6963Detail[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const found: Eip6963Detail[] = [];
    const onAnnounce = (ev: Event) => {
      const c = ev as CustomEvent<Eip6963Detail>;
      if (c.detail?.info?.uuid && !found.some((x) => x.info.uuid === c.detail.info.uuid)) {
        found.push(c.detail);
        setProviders([...found]);
      }
    };
    window.addEventListener("eip6963:announceProvider", onAnnounce);
    window.dispatchEvent(new Event("eip6963:requestProvider"));
    return () => window.removeEventListener("eip6963:announceProvider", onAnnounce);
  }, []);

  const isDetected = (brand: WalletBrandId): boolean => {
    const meta = WALLETS.find((w) => w.id === brand);
    if (meta && providers.some((p) => p.info.rdns.toLowerCase().includes(meta.rdns))) {
      return true;
    }
    if (typeof window === "undefined") return false;
    const win = window as unknown as {
      ethereum?: Eip1193Provider;
      okxwallet?: Eip1193Provider;
    };
    if (brand === "okx" && (win.okxwallet || win.ethereum?.isOkxWallet)) return true;
    if (brand === "rabby" && win.ethereum?.isRabby) return true;
    if (brand === "coinbase" && win.ethereum?.isCoinbaseWallet) return true;
    if (brand === "metamask" && win.ethereum?.isMetaMask && !win.ethereum?.isRabby) return true;
    return false;
  };

  const connectWallet = async (brand: WalletBrandId) => {
    setError(null);
    setBusy(brand);
    try {
      const meta = WALLETS.find((w) => w.id === brand);
      const matched = meta
        ? providers.find((p) => p.info.rdns.toLowerCase().includes(meta.rdns))
        : undefined;
      const win = window as unknown as {
        ethereum?: Eip1193Provider;
        okxwallet?: Eip1193Provider;
      };
      const prov =
        matched?.provider ??
        (brand === "okx" && win.okxwallet ? win.okxwallet : win.ethereum ?? null);

      if (!prov) {
        setError(
          `${meta?.name || "Wallet"} extension is not detected in this browser. Switch to Address or Email below to connect immediately.`
        );
        setBusy(null);
        return;
      }

      const accounts = await prov.request({ method: "eth_requestAccounts" });
      if (!accounts?.length) {
        setError("Wallet connection canceled.");
        setBusy(null);
        return;
      }

      signIn({
        address: accounts[0],
        displayName: `${meta?.name || "Wallet"} Trader`,
        authMethod: "wallet",
        signedInAt: Date.now(),
      });
      router.push("/market");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not connect wallet.");
    } finally {
      setBusy(null);
    }
  };

  const submitAddress = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmed = addrInput.trim();
    if (!/^0x[a-fA-F0-9]{40}$/.test(trimmed)) {
      setError("Enter a valid 42 character EVM wallet address starting with 0x.");
      return;
    }
    signIn({
      address: trimmed,
      displayName: nameInput.trim() || "Settlement Desk Member",
      authMethod: "address",
      signedInAt: Date.now(),
    });
    router.push("/market");
  };

  const submitEmail = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const mail = emailInput.trim();
    if (!mail || !mail.includes("@")) {
      setError("Enter a valid email address.");
      return;
    }
    const bound =
      addrInput.trim() && /^0x[a-fA-F0-9]{40}$/.test(addrInput.trim())
        ? addrInput.trim()
        : SAMPLE_DESK_ADDR;
    signIn({
      address: bound,
      displayName: nameInput.trim() || mail.split("@")[0],
      email: mail,
      authMethod: "email",
      signedInAt: Date.now(),
    });
    router.push("/market");
  };

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-12 sm:py-16">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left Institutional Context Panel */}
        <div className="lg:col-span-5 rounded-[26px] bg-[#0B1220] border border-[#1E293B] p-8 sm:p-10 text-white flex flex-col justify-between space-y-8">
          <div className="space-y-5">
            <PeerLatchLogo size="lg" theme="dark" />
            <h1 className="font-display text-[30px] font-bold leading-tight">
              Connect Your Settlement Wallet
            </h1>
            <p className="text-[14.5px] leading-relaxed text-[#94A3B8]">
              Your EVM address binds escrow locks, verifies buyer receipt proofs,
              and receives released USDC, USDT, or ETH directly from the vault.
            </p>
          </div>

          <div className="space-y-3.5">
            {[
              "Zero custody over your off chain bank or PayPal credentials",
              "Instant Base Sepolia and Base Mainnet wallet compatibility",
              "One click sample desk wallet available for instant walkthroughs",
            ].map((point) => (
              <div key={point} className="flex items-start gap-2.5 text-[13.5px] text-[#E2E8F0]">
                <Check className="h-4.5 w-4.5 shrink-0 text-[#FF4D00] mt-0.5" />
                <span>{point}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Right Interactive Connect Form */}
        <div className="lg:col-span-7 rounded-[26px] border border-[#E2E8F0] bg-white p-7 sm:p-10 shadow-xs space-y-6">
          <div>
            <h2 className="font-display text-[24px] font-bold text-[#0F172A]">
              Choose Sign In Method
            </h2>
            <p className="mt-1 text-[14px] text-[#64748B]">
              Sign in with a browser wallet, paste an EVM address, or link an email desk profile.
            </p>
          </div>

          {session && (
            <div className="rounded-2xl border border-[#CBD5E1] bg-[#F8FAFC] p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[12px] font-extrabold text-[#0F4C5C]">
                  Connected Desk Session
                </div>
                <div className="truncate font-mono text-[12.5px] text-[#0F172A]">
                  {session.address}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Link
                  href="/market"
                  className="rounded-xl bg-[#FF4D00] px-3.5 py-2 text-[12.5px] font-bold text-white"
                >
                  Orderbook
                </Link>
                <button
                  type="button"
                  onClick={signOut}
                  className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-[12.5px] font-bold text-[#475569]"
                >
                  Switch
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-1.5">
            {[
              { id: "wallet" as const, label: "Wallet", icon: Wallet },
              { id: "address" as const, label: "Address", icon: KeyRound },
              { id: "email" as const, label: "Email", icon: Mail },
            ].map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTab(item.id);
                    setError(null);
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2 py-2.5 text-[13px] font-bold transition ${
                    active
                      ? "bg-[#0B1220] text-white shadow-2xs"
                      : "text-[#475569] hover:text-[#0F172A]"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {error && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] font-semibold text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {tab === "wallet" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {WALLETS.map((w) => {
                  const det = isDetected(w.id);
                  return (
                    <button
                      key={w.id}
                      type="button"
                      disabled={busy !== null}
                      onClick={() => connectWallet(w.id)}
                      className="flex items-center gap-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-left transition hover:-translate-y-0.5 hover:border-[#0F172A] hover:bg-white"
                    >
                      <WalletLogo brand={w.id} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="truncate text-[14.5px] font-bold text-[#0F172A]">
                            {w.name}
                          </span>
                          {busy === w.id && (
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#FF4D00]" />
                          )}
                        </div>
                        <div className="mt-0.5 text-[11.5px] font-semibold">
                          {det ? (
                            <span className="text-[#059669]">Detected</span>
                          ) : (
                            <span className="text-[#64748B]">{w.label}</span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => {
                  signIn({
                    address: SAMPLE_DESK_ADDR,
                    displayName: "Desk Reviewer",
                    authMethod: "address",
                    signedInAt: Date.now(),
                  });
                  router.push("/market");
                }}
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#FF4D00] px-5 py-3.5 text-[14.5px] font-bold text-white hover:bg-[#E04300] transition"
              >
                <span>Continue With Sample Desk Wallet</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}

          {tab === "address" && (
            <form onSubmit={submitAddress} className="space-y-4">
              <div>
                <label className="block text-[13px] font-bold text-[#0F172A] mb-1.5">
                  Desk Display Name
                </label>
                <input
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Atlas Settlement Desk"
                  className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-3 text-[14px] outline-none focus:border-[#0F172A] focus:bg-white"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[13px] font-bold text-[#0F172A]">
                    EVM Wallet Address
                  </label>
                  <button
                    type="button"
                    onClick={() => setAddrInput(SAMPLE_DESK_ADDR)}
                    className="text-[12px] font-bold text-[#FF4D00] hover:underline"
                  >
                    Fill Sample
                  </button>
                </div>
                <input
                  type="text"
                  value={addrInput}
                  onChange={(e) => setAddrInput(e.target.value)}
                  placeholder="0x71C7656EC7ab88b098defB751B7401B5f6d8976F"
                  className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-3 font-mono text-[13px] outline-none focus:border-[#0F172A] focus:bg-white"
                />
              </div>

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#FF4D00] px-6 py-3.5 text-[15px] font-bold text-white hover:bg-[#E04300] transition"
              >
                <span>Enter Live Orderbook</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          )}

          {tab === "email" && (
            <form onSubmit={submitEmail} className="space-y-4">
              <div>
                <label className="block text-[13px] font-bold text-[#0F172A] mb-1.5">
                  Trader Name
                </label>
                <input
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Trader Desk"
                  className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-3 text-[14px] outline-none focus:border-[#0F172A] focus:bg-white"
                />
              </div>
              <div>
                <label className="block text-[13px] font-bold text-[#0F172A] mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="trader@desk.xyz"
                  className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-3 text-[14px] outline-none focus:border-[#0F172A] focus:bg-white"
                />
              </div>
              <div>
                <label className="block text-[13px] font-bold text-[#0F172A] mb-1.5">
                  Optional EVM Payout Address
                </label>
                <input
                  type="text"
                  value={addrInput}
                  onChange={(e) => setAddrInput(e.target.value)}
                  placeholder="Leave empty to use default desk address"
                  className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-3 font-mono text-[13px] outline-none focus:border-[#0F172A] focus:bg-white"
                />
              </div>

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#FF4D00] px-6 py-3.5 text-[15px] font-bold text-white hover:bg-[#E04300] transition"
              >
                <span>Connect to Orderbook</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          )}

          <div className="flex items-center gap-2 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-[12.5px] text-[#475569]">
            <Lock className="h-4 w-4 shrink-0 text-[#0F4C5C]" />
            <span>
              Your session stays local in your browser. PeerLatch never requests
              private keys or off chain bank credentials.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
