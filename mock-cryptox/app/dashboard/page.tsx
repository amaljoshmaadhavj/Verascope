import React from "react";
import { Badge } from "../../components/ui/Badge";
import { PriceTicker } from "../../components/crypto/PriceTicker";
import { CryptoCard } from "../../components/crypto/CryptoCard";
import { Bitcoin, ShieldCheck, ArrowUpRight, ArrowDownRight } from "lucide-react";

export default function DashboardPage() {
  return (
    <div className="flex flex-col flex-1 w-full bg-white animate-fade-in">
      <PriceTicker />

      <main className="container mx-auto px-4 md:px-6 py-12">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-10">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 mb-2">Welcome back, User</h1>
            <div className="flex items-center text-sm font-medium text-green-600 bg-green-50 px-3 py-1 rounded-full w-fit">
              <ShieldCheck size={16} className="mr-1" /> Verified via Zero-Knowledge
            </div>
          </div>
          
          <div className="mt-4 md:mt-0 bg-gray-50 p-4 rounded-xl border border-gray-100 min-w-[250px]">
            <p className="text-sm font-medium text-gray-500 mb-1">Total Portfolio Value</p>
            <h2 className="text-3xl font-extrabold text-gray-900">₹0.00</h2>
            <p className="text-sm font-medium text-green-600 mt-1 flex items-center">
              <ArrowUpRight size={14} className="mr-1" /> +0.00% (24h)
            </p>
          </div>
        </div>

        <h3 className="text-xl font-bold text-gray-900 mb-6">Market Overview</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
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
            change="-1.15%" 
            isPositive={false}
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
      </main>
    </div>
  );
}