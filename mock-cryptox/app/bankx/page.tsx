"use client";

import React from "react";
import { ShieldCheck, ArrowRight, Lock, Zap, ChevronRight, Fingerprint, Building2 } from "lucide-react";
import Link from "next/link";

export default function BankXPage() {
  return (
    <>
      {/* Hero Section */}
      <section className="container mx-auto px-6 pt-20 pb-16 md:pt-32 md:pb-24 grid md:grid-cols-2 gap-16 items-center">
        <div className="animate-fade-in">
          <div className="inline-flex items-center px-4 py-2 rounded-full text-sm font-bold mb-8 shadow-inner-glow uppercase tracking-wide" style={{ backgroundColor: "var(--bankx-tertiary)", color: "var(--bankx-primary)" }}>
            <ShieldCheck size={16} fill="currentColor" className="mr-2" /> Member FDIC • 50M+ Customers
          </div>
          <h1 className="text-5xl md:text-7xl font-extrabold leading-[1.15] mb-6 tracking-tight">
            Banking designed <br />
            for the <span style={{ color: "var(--bankx-secondary)" }}>modern world.</span>
          </h1>
          <p className="text-xl mb-10 max-w-lg leading-relaxed" style={{ color: "var(--bankx-text-muted)" }}>
            Open a premium checking or savings account instantly. No branches, no paperwork. Just verify your identity securely with Verascope and start banking.
          </p>
          
          <div className="flex flex-col sm:flex-row gap-4">
            <Link href="/bankx/verify">
              <button 
                className="bankx-btn-primary flex items-center justify-center text-lg px-8 py-4 font-bold"
              >
                Open Account with Verascope <ChevronRight size={20} className="ml-2" />
              </button>
            </Link>
          </div>

          <div className="mt-14 flex items-center gap-10 text-sm font-semibold" style={{ color: "var(--bankx-text-muted)" }}>
            <div className="flex flex-col gap-1">
              <span className="text-3xl font-extrabold" style={{ color: "var(--bankx-text-primary)" }}>$150B+</span>
              <span>Assets Managed</span>
            </div>
            <div className="w-px h-12 bg-gray-200"></div>
            <div className="flex flex-col gap-1">
              <span className="text-3xl font-extrabold" style={{ color: "var(--bankx-text-primary)" }}>4.5%</span>
              <span>High-Yield APY</span>
            </div>
          </div>
        </div>

        {/* KYC Interactive CTA Card Section */}
        <div id="kyc-section" className="flex justify-center md:justify-end animate-fade-in" style={{ animationDelay: '0.2s' }}>
          <div className="w-full max-w-md relative">
            {/* Decorative accent behind the card */}
            <div className="absolute -inset-0.5 rounded-2xl blur-md opacity-50 -z-10" style={{ background: "linear-gradient(45deg, var(--bankx-primary), transparent)" }}></div>
            
            <div className="bankx-card relative overflow-hidden flex flex-col items-center border-t border-l" style={{ borderColor: "rgba(255,255,255,0.6)" }}>
              <div className="mb-8 w-20 h-20 rounded-full flex items-center justify-center shadow-inner-glow" style={{ backgroundColor: "var(--bankx-bg-page)", color: "var(--bankx-tertiary)" }}>
                <Fingerprint size={40} />
              </div>
              <h2 className="text-3xl font-extrabold mb-3 text-center">Instant Setup</h2>
              <p className="text-center mb-10 text-base leading-relaxed" style={{ color: "var(--bankx-text-muted)" }}>
                No branches. No endless manual document uploads. Use your Verascope credentials to instantly open your BankX checking account in seconds.
              </p>

              <Link href="/bankx/verify" className="w-full">
                <button 
                  className="bankx-btn-primary w-full flex items-center justify-center py-4 text-lg font-bold"
                >
                  Continue with Verascope <ArrowRight size={24} className="ml-3" />
                </button>
              </Link>
              
              <div className="mt-6 flex items-center gap-2 text-xs font-bold uppercase tracking-wider" style={{ color: "var(--bankx-text-muted)" }}>
                <ShieldCheck size={16} style={{ color: "var(--bankx-success)" }} /> Verified securely on-device
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-24 relative z-10 border-t" style={{ backgroundColor: "var(--bankx-bg-card)", borderColor: "rgba(30, 35, 41, 0.05)" }}>
        <div className="container mx-auto px-6">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <h2 className="text-4xl font-extrabold mb-4">Why choose BankX?</h2>
            <p className="text-lg" style={{ color: "var(--bankx-text-muted)" }}>
              A real bank built with next-generation technology. We give you absolute control over your money and data.
            </p>
          </div>
          
          <div className="grid md:grid-cols-3 gap-8">
            {[
              {
                icon: <Zap size={32} />,
                title: "Lightning Fast Onboarding",
                desc: "Say goodbye to manual document verification. Our Verascope integration approves you in milliseconds."
              },
              {
                icon: <Lock size={32} />,
                title: "Zero-Knowledge Privacy",
                desc: "Your sensitive PII never leaves your device. We verify you meet regulatory rules via cryptography."
              },
              {
                icon: <Building2 size={32} />,
                title: "FDIC Insured up to $250k",
                desc: "Your deposits are fully insured. We combine traditional banking security with next-generation tech."
              }
            ].map((feature, idx) => (
              <div key={idx} className="bg-white rounded-2xl p-8 transition-transform hover:-translate-y-1" style={{ boxShadow: "0 8px 24px -4px rgba(30, 35, 41, 0.04)", border: "1px solid rgba(30, 35, 41, 0.04)" }}>
                <div className="w-14 h-14 rounded-full flex items-center justify-center mb-6" style={{ backgroundColor: "rgba(240, 185, 10, 0.15)", color: "var(--bankx-secondary)" }}>
                  {feature.icon}
                </div>
                <h3 className="text-xl font-bold mb-3">{feature.title}</h3>
                <p className="leading-relaxed" style={{ color: "var(--bankx-text-muted)" }}>{feature.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}