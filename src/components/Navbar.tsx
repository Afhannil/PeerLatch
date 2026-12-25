"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { LogOut, Menu, Plus, ShieldCheck, Wallet, X } from "lucide-react";
import { PeerLatchLogo } from "./PeerLatchLogo";
import { useDeskSession } from "./DeskSessionProvider";
import { formatShortAddress } from "@/lib/clipboard";

const NAV_ITEMS = [
  { href: "/", label: "Desk" },
  { href: "/market", label: "Orderbook" },
  { href: "/create", label: "Create Escrow" },
  { href: "/ledger", label: "Audit Ledger" },
  { href: "/vault", label: "Smart Vault" },
];

export function Navbar() {
  const pathname = usePathname();
  const { session, signOut } = useDeskSession();
  const [menuOpen, setMenuOpen] = useState(false);
  const [primusLive, setPrimusLive] = useState(false);

  useEffect(() => {
    fetch("/api/primus/status")
      .then((r) => r.json())
      .then((d: { configured?: boolean }) => setPrimusLive(Boolean(d.configured)))
      .catch(() => setPrimusLive(false));
  }, []);

  return (
    <header className="sticky top-0 z-40">
      {/* Primus Signature Orange Top Protocol Strip */}
      <div className="bg-[#FF4D00] text-white text-[12px] border-b border-[#E04300]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 h-9 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 overflow-x-auto whitespace-nowrap">
            <span className="inline-flex items-center gap-1.5 font-bold text-white">
              <span
                className={`h-2 w-2 rounded-full ${
                  primusLive ? "bg-white anim-pulse-dot" : "bg-[#FFE2CC]"
                }`}
              />
              <span>
                {primusLive
                  ? "Primus zkTLS Live Keys Active"
                  : "Local Preview Mode · Awaiting Primus App Keys"}
              </span>
            </span>
            <span className="hidden sm:inline text-white/90 font-medium">
              Rails: Wise · Revolut · PayPal · Binance Pay
            </span>
          </div>
          <div className="hidden md:flex items-center gap-4 font-mono text-[11.5px] text-white/95">
            <span>Escrow Fee: 0.00%</span>
            <span className="inline-flex items-center gap-1 font-bold text-white">
              <ShieldCheck className="h-3.5 w-3.5 text-white" />
              <span>Base Sepolia Ready</span>
            </span>
          </div>
        </div>
      </div>

      {/* Main Navigation Bar */}
      <div className="border-b border-[#F0DFD4] bg-white/92 backdrop-blur-md">
        <div className="mx-auto flex h-[70px] max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-8">
            <Link href="/" aria-label="PeerLatch Home">
              <PeerLatchLogo size="md" theme="light" />
            </Link>

            <nav className="hidden lg:flex items-center gap-1.5">
              {NAV_ITEMS.map((item) => {
                const active =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`rounded-xl px-3.5 py-2 text-[14px] font-bold transition ${
                      active
                        ? "bg-[#FFF1E8] text-[#FF4D00] border border-[#FFD1B8]"
                        : "text-[#5C4B41] hover:bg-[#FFF6F0] hover:text-[#16100C]"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="hidden lg:flex items-center gap-2.5">
            {session ? (
              <>
                <Link
                  href="/market"
                  className="inline-flex items-center gap-2 rounded-xl border border-[#F0DFD4] bg-[#FFF8F4] px-3.5 py-2 text-[13px] font-bold text-[#16100C] hover:border-[#FF4D00]"
                >
                  <span className="h-2 w-2 rounded-full bg-[#059669]" />
                  <span className="font-mono text-[12.5px]">
                    {formatShortAddress(session.address)}
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={signOut}
                  aria-label="Sign Out"
                  title="Sign Out"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#F0DFD4] bg-white text-[#5C4B41] hover:text-[#16100C] hover:border-[#16100C]"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="rounded-xl border border-[#EBD5C8] bg-white px-4 py-2 text-[14px] font-bold text-[#16100C] hover:border-[#16100C] transition"
                >
                  Connect Desk
                </Link>
                <Link
                  href="/create"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF4D00] px-4.5 py-2 text-[14px] font-bold text-white shadow-[0_6px_18px_rgba(255,77,0,0.32)] hover:bg-[#E04300] transition"
                >
                  <Plus className="h-4 w-4" />
                  <span>Open Escrow</span>
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Toggle Menu"
            className="inline-flex lg:hidden h-10 w-10 items-center justify-center rounded-xl border border-[#F0DFD4] bg-white text-[#16100C]"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {menuOpen && (
          <div className="lg:hidden border-t border-[#F0DFD4] bg-white px-4 py-4 space-y-1.5 shadow-xl">
            {NAV_ITEMS.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className={`block rounded-xl px-4 py-2.5 text-[15px] font-bold ${
                    active
                      ? "bg-[#FFF1E8] text-[#FF4D00]"
                      : "text-[#16100C] hover:bg-[#FFF6F0]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            <div className="pt-3 border-t border-[#F0DFD4] flex items-center gap-2">
              {session ? (
                <>
                  <div className="flex-1 inline-flex items-center gap-2 rounded-xl border border-[#F0DFD4] bg-[#FFF8F4] px-3 py-2 font-mono text-[13px]">
                    <Wallet className="h-4 w-4 text-[#FF4D00]" />
                    <span>{formatShortAddress(session.address)}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      signOut();
                      setMenuOpen(false);
                    }}
                    className="rounded-xl border border-[#F0DFD4] px-4 py-2 text-[14px] font-bold"
                  >
                    Sign Out
                  </button>
                </>
              ) : (
                <>
                  <Link
                    href="/login"
                    onClick={() => setMenuOpen(false)}
                    className="flex-1 text-center rounded-xl border border-[#EBD5C8] px-4 py-2.5 text-[14px] font-bold text-[#16100C]"
                  >
                    Connect Desk
                  </Link>
                  <Link
                    href="/create"
                    onClick={() => setMenuOpen(false)}
                    className="flex-1 text-center rounded-xl bg-[#FF4D00] px-4 py-2.5 text-[14px] font-bold text-white"
                  >
                    Open Escrow
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
