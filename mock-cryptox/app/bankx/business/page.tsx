import React from "react";
import { ChevronRight } from "lucide-react";
import Link from "next/link";

export default function BusinessPage() {
  return (
    <div className="container mx-auto px-6 py-24 animate-fade-in">
      <div className="max-w-3xl">
        <div className="inline-flex items-center px-4 py-2 rounded-full text-sm font-bold mb-8 shadow-inner-glow uppercase tracking-wide" style={{ backgroundColor: "var(--bankx-tertiary)", color: "var(--bankx-primary)" }}>
          Business Banking
        </div>
        <h1 className="text-5xl font-extrabold mb-6">
          Powering the next generation of business.
        </h1>
        <p className="text-xl mb-10 leading-relaxed" style={{ color: "var(--bankx-text-muted)" }}>
          Everything your business needs to scale, from zero-fee accounts to corporate cards and rapid invoicing tools. Complete KYB instantly through Verascope.
        </p>
        <Link href="/bankx">
          <button className="bankx-btn-primary flex items-center justify-center text-lg px-8 py-4 font-bold">
            Open Business Account <ChevronRight size={20} className="ml-2" />
          </button>
        </Link>
      </div>
    </div>
  );
}