import React from "react";
import { ChevronRight } from "lucide-react";
import Link from "next/link";

export default function LoansPage() {
  return (
    <div className="container mx-auto px-6 py-24 animate-fade-in">
      <div className="max-w-3xl">
        <div className="inline-flex items-center px-4 py-2 rounded-full text-sm font-bold mb-8 shadow-inner-glow uppercase tracking-wide" style={{ backgroundColor: "var(--bankx-tertiary)", color: "var(--bankx-primary)" }}>
          Personal Loans
        </div>
        <h1 className="text-5xl font-extrabold mb-6">
          Loans without the hassle.
        </h1>
        <p className="text-xl mb-10 leading-relaxed" style={{ color: "var(--bankx-text-muted)" }}>
          Competitive fixed rates, zero origination fees, and next-day funding. Pre-qualify instantly using your Verascope identity without impacting your credit score.
        </p>
        <Link href="/bankx">
          <button className="bankx-btn-primary flex items-center justify-center text-lg px-8 py-4 font-bold">
            Check Your Rate <ChevronRight size={20} className="ml-2" />
          </button>
        </Link>
      </div>
    </div>
  );
}