import React from "react";
import Link from "next/link";
import { Button } from "../components/ui/Button";
import { PriceTicker } from "../components/crypto/PriceTicker";
import { CryptoCard } from "../components/crypto/CryptoCard";
import { Badge } from "../components/ui/Badge";
import { Bitcoin, ShieldCheck, Zap, Coins, Users, ArrowRight } from "lucide-react";

export default function Home() {
  return (
    <div className="flex flex-col flex-1 w-full bg-white animate-fade-in">
      {/* Price Ticker */}
      <PriceTicker />

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-[#F0F4FF]">
        <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-20 mix-blend-overlay"></div>
        <div className="container mx-auto px-4 md:px-6 py-24 md:py-32 relative z-10 flex flex-col items-center text-center">
          <Badge variant="success" className="mb-8 px-4 py-1.5 text-sm">
            🚀 New: Instant ZK Onboarding Live
          </Badge>

          <h1 className="text-5xl md:text-[72px] font-extrabold tracking-tight text-gray-900 leading-tight mb-6 max-w-4xl">
            India's Simplest <br className="hidden md:block" />
            <span className="text-accent">Crypto Exchange</span>
          </h1>

          <p className="text-xl md:text-2xl text-gray-700 mb-10 max-w-2xl font-medium">
            Start investing in 100+ cryptocurrencies. Secure, compliant, and privacy-first with Verascope zero-knowledge verification.
          </p>

          <div className="flex flex-col items-center gap-6 w-full">
            <div className="flex flex-wrap justify-center gap-4 w-full sm:w-auto">
              <Link href="/onboard">
                <Button variant="primary" className="w-full sm:w-auto text-lg px-8 py-4">
                  Our Solution
                  <ArrowRight className="ml-2" size={20} />
                </Button>
              </Link>
              <Link href="/onboard/signup">
                <Button variant="secondary" className="w-full sm:w-auto text-lg px-8 py-4 bg-white border border-gray-200">
                  Existing Solution
                </Button>
              </Link>
            </div>

            <div className="flex flex-wrap justify-center gap-4 w-full mt-4">
              <Link href="/verify-age">
                <Button variant="secondary" className="text-md px-6 py-2 bg-gray-50 border border-gray-200">
                  <ShieldCheck className="mr-2" size={16} />
                  Demo: Verify Your Age
                </Button>
              </Link>
              <Link href="/admin/rings">
                <Button variant="secondary" className="text-md px-6 py-2 bg-red-50 text-primary border border-red-100 hover:bg-red-100">
                  <ShieldCheck className="mr-2" size={16} />
                  Demo: Admin SOC
                </Button>
              </Link>
            </div>
          </div>

          <div className="mt-16 grid grid-cols-2 md:grid-cols-3 gap-8 md:gap-16 pt-8 border-t border-blue-200/60">
            <div>
              <p className="text-3xl font-bold text-gray-900 mb-1">10M+</p>
              <p className="text-sm font-medium text-gray-600">Registered Users</p>
            </div>
            <div>
              <p className="text-3xl font-bold text-gray-900 mb-1">₹10K+ Cr</p>
              <p className="text-sm font-medium text-gray-600">Quarterly Volume</p>
            </div>
            <div className="col-span-2 md:col-span-1 border-t md:border-t-0 border-blue-200/60 pt-8 md:pt-0">
              <p className="text-3xl font-bold text-gray-900 mb-1">100+</p>
              <p className="text-sm font-medium text-gray-600">Cryptos Supported</p>
            </div>
          </div>
        </div>
      </section>

      {/* Features grid */}
      <section className="py-24 container mx-auto px-4 md:px-6">
        <h2 className="text-3xl md:text-4xl font-bold text-center text-gray-900 mb-16">Why Trade on CryptoX?</h2>

        <div className="grid md:grid-cols-3 gap-8">
          <div className="bg-gray-50 rounded-2xl p-8 border border-gray-100">
            <ShieldCheck className="text-primary w-12 h-12 mb-6" />
            <h3 className="text-xl font-bold text-gray-900 mb-3">Absolute Security</h3>
            <p className="text-gray-600">100% compliant but 100% private. We verify your identity using ZK-Proofs, meaning we never store your actual age or name. Just mathematical proof.</p>
          </div>

          <div className="bg-gray-50 rounded-2xl p-8 border border-gray-100">
            <Zap className="text-primary w-12 h-12 mb-6" />
            <h3 className="text-xl font-bold text-gray-900 mb-3">Instant KYC</h3>
            <p className="text-gray-600">Forget waiting 24 hours. Connect your Verascope wallet, complete a biometric check, and start trading in under 60 seconds.</p>
          </div>

          <div className="bg-gray-50 rounded-2xl p-8 border border-gray-100">
            <Coins className="text-primary w-12 h-12 mb-6" />
            <h3 className="text-xl font-bold text-gray-900 mb-3">Zero Hidden Fees</h3>
            <p className="text-gray-600">Transparent pricing. What you see is exactly what you pay. Deep liquidity ensures you get the best market rates.</p>
          </div>
        </div>
      </section>

      {/* Markets Preview */}
      <section className="py-24 bg-gray-50 border-y border-gray-100">
        <div className="container mx-auto px-4 md:px-6">
          <div className="flex justify-between items-end mb-12">
            <div>
              <h2 className="text-3xl md:text-[36px] font-bold text-gray-900 mb-2">Top Gainers</h2>
              <p className="text-gray-600">Discover trending cryptocurrencies</p>
            </div>
            <Link href="/markets" className="hidden md:flex items-center text-accent font-medium hover:text-accent-hover">
              View All Markets <ArrowRight size={16} className="ml-1" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <CryptoCard
              name="Bitcoin"
              symbol="BTC"
              price="₹54,32,000"
              change="+2.40%"
              isPositive={true}
              icon={<Bitcoin strokeWidth={1.5} />}
            />
            <CryptoCard
              name="Ethereum"
              symbol="ETH"
              price="₹2,85,400"
              change="+1.20%"
              isPositive={true}
              icon={<div className="font-bold">Ξ</div>}
            />
            <CryptoCard
              name="Solana"
              symbol="SOL"
              price="₹12,450"
              change="+8.45%"
              isPositive={true}
              icon={<div className="font-bold">S</div>}
            />
            <CryptoCard
              name="Ripple"
              symbol="XRP"
              price="₹54.20"
              change="+5.60%"
              isPositive={true}
              icon={<div className="font-bold">✕</div>}
            />
          </div>

          <Link href="/markets" className="mt-8 flex justify-center md:hidden items-center text-accent font-medium">
            View All Markets <ArrowRight size={16} className="ml-1" />
          </Link>
        </div>
      </section>
    </div>
  );
}
