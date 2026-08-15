import React from "react";
import { Building2, Hexagon, Menu } from "lucide-react";
import Link from "next/link";

export default function BankXLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen relative overflow-x-clip flex flex-col font-sans" style={{ backgroundColor: "var(--bankx-bg-page)", color: "var(--bankx-text-primary)" }}>
      {/* Decorative ambient background elements - Binance Style */}
      <div className="absolute top-[-10%] right-[-5%] w-[60%] h-[60%] rounded-full blur-[180px] opacity-[0.2] pointer-events-none" style={{ background: "radial-gradient(circle, var(--bankx-primary) 0%, transparent 70%)" }}></div>
      <div className="absolute bottom-[-10%] left-[-10%] w-[50%] h-[50%] rounded-full blur-[150px] opacity-[0.05] pointer-events-none" style={{ background: "var(--bankx-tertiary)" }}></div>

      {/* BankX Navbar */}
      <nav className="sticky top-0 z-50 w-full backdrop-blur-xl border-b" style={{ backgroundColor: "rgba(255, 255, 255, 0.9)", borderColor: "rgba(30, 35, 41, 0.08)" }}>
        <div className="container mx-auto px-6 h-20 flex items-center justify-between">
          <Link href="/bankx" className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg shadow-inner-glow flex items-center justify-center text-gray-900" style={{ backgroundColor: "var(--bankx-primary)" }}>
              <Building2 size={24} fill="currentColor" className="opacity-90" />
            </div>
            <span className="font-bold text-2xl tracking-tight" style={{ color: "var(--bankx-tertiary)" }}>Bank<span style={{ color: "var(--bankx-secondary)" }}>X</span></span>
          </Link>
          
          <div className="hidden md:flex items-center gap-8 font-medium">
            <Link href="/bankx/checking" className="hover:text-yellow-600 transition-colors" style={{ color: "var(--bankx-text-muted)" }}>Checking</Link>
            <Link href="/bankx/savings" className="hover:text-yellow-600 transition-colors" style={{ color: "var(--bankx-text-muted)" }}>Savings</Link>
            <Link href="/bankx/credit-cards" className="hover:text-yellow-600 transition-colors" style={{ color: "var(--bankx-text-muted)" }}>Credit Cards</Link>
            <Link href="/bankx/loans" className="hover:text-yellow-600 transition-colors" style={{ color: "var(--bankx-text-muted)" }}>Loans</Link>
            <Link href="/bankx/business" className="hover:text-yellow-600 transition-colors" style={{ color: "var(--bankx-text-muted)" }}>Business</Link>
          </div>

          <div className="hidden md:flex items-center gap-4">
            <button className="font-medium transition-colors hover:text-yellow-600" style={{ color: "var(--bankx-text-primary)" }}>Log In</button>
            <Link href="/bankx">
              <button className="bankx-btn-primary">Open Account</button>
            </Link>
          </div>
          
          <button className="md:hidden text-gray-800">
            <Menu size={28} />
          </button>
        </div>
      </nav>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col z-10">
        {children}
      </main>

      {/* BankX Footer */}
      <footer className="border-t py-12" style={{ backgroundColor: "var(--bankx-bg-page)", borderColor: "rgba(30, 35, 41, 0.08)" }}>
        <div className="container mx-auto px-6 flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="flex items-center gap-2">
            <Building2 size={20} style={{ color: "var(--bankx-secondary)", fill: "currentColor" }} />
            <span className="font-bold text-xl" style={{ color: "var(--bankx-tertiary)" }}>BankX</span>
          </div>
          
          <div className="flex flex-wrap justify-center gap-6 text-sm font-medium" style={{ color: "var(--bankx-text-muted)" }}>
            <Link href="#" className="hover:text-yellow-600 transition-colors">Privacy Policy</Link>
            <Link href="#" className="hover:text-yellow-600 transition-colors">Terms of Service</Link>
            <Link href="#" className="hover:text-yellow-600 transition-colors">Fees</Link>
            <Link href="#" className="hover:text-yellow-600 transition-colors">Support</Link>
          </div>
          
          <div className="text-sm text-right font-medium" style={{ color: "var(--bankx-text-muted)" }}>
            &copy; {new Date().getFullYear()} BankX Financial. Member FDIC.
          </div>
        </div>
      </footer>
    </div>
  );
}