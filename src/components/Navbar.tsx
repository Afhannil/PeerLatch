"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { LogOut, Menu, Plus, Wallet, X } from "lucide-react";
import { PeerLatchLogo } from "./PeerLatchLogo";
import { BaseLogo } from "./BrandMarks";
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
      {/* Signature Primus Orange Status Strip */}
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
                  ? "Primus zkTLS Live"
                  : "Local Preview Mode · Awaiting Primus App Keys"}
              </span>
            </span>
            <span className="hidden sm:inline text-white/90 font-medium">
              Rails: Wise · Revolut · PayPal · Binance Pay
            </span>
          </div>
          <div className="hidden md:flex items-center gap-4 font-mono text-[11.5px] text-white/95">
            <span>Escrow Fee: 0.00%</span>
            <span className="inline-flex items-center gap-1.5 font-bold text-white">
              <BaseLogo size={14} />
              <span>Base Sepolia Ready</span>
            </span>
          </div>
        </div>
      </div>

      {/* Main Navigation Bar */}
      <div className="border-b border-[#E2E8F0] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-[70px] max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-8">
            <Link href="/" aria-label="PeerLatch Home">
              <PeerLatchLogo size="md" theme="light" />
            </Link>

            <nav className="hidden lg:flex items-center gap-1">
              {NAV_ITEMS.map((item) => {
                const active =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`rounded-lg px-3.5 py-2 text-[14px] font-semibold transition ${
                      active
                        ? "bg-[#F1F5F9] text-[#0F172A] font-bold"
                        : "text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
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
                  className="inline-flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-[13px] font-bold text-[#0F172A] hover:border-[#0F172A]"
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
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#475569] hover:text-[#0F172A] hover:border-[#0F172A]"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="rounded-xl border border-[#CBD5E1] bg-white px-4 py-2 text-[14px] font-bold text-[#0F172A] hover:border-[#0F172A] transition"
                >
                  Connect Desk
                </Link>
                <Link
                  href="/create"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF4D00] px-4.5 py-2 text-[14px] font-bold text-white shadow-[0_4px_14px_rgba(255,77,0,0.28)] hover:bg-[#E04300] transition"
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
            className="inline-flex lg:hidden h-10 w-10 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#0F172A]"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {menuOpen && (
          <div className="lg:hidden border-t border-[#E2E8F0] bg-white px-4 py-4 space-y-1.5 shadow-xl">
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
                      ? "bg-[#F1F5F9] text-[#0F172A]"
                      : "text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            <div className="pt-3 border-t border-[#E2E8F0] flex items-center gap-2">
              {session ? (
                <>
                  <div className="flex-1 inline-flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 font-mono text-[13px]">
                    <Wallet className="h-4 w-4 text-[#FF4D00]" />
                    <span>{formatShortAddress(session.address)}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      signOut();
                      setMenuOpen(false);
                    }}
                    className="rounded-xl border border-[#E2E8F0] px-4 py-2 text-[14px] font-bold"
                  >
                    Sign Out
                  </button>
                </>
              ) : (
                <>
                  <Link
                    href="/login"
                    onClick={() => setMenuOpen(false)}
                    className="flex-1 text-center rounded-xl border border-[#CBD5E1] px-4 py-2.5 text-[14px] font-bold text-[#0F172A]"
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
