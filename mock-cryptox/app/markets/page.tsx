"use client";
import React from "react";
import { Button } from "../../components/ui/Button";

export default function MarketsPage() {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="max-w-4xl mx-auto px-4 py-20 text-center">
        <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-6">CryptoX Markets</h1>
        <p className="text-xl text-gray-600 mb-8 max-w-2xl mx-auto">
          Explore top gainers, new listings, and the overall market cap in real-time.
        </p>
        <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100 max-w-3xl mx-auto mb-10">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-left">
            <div>
              <p className="text-sm text-gray-500 mb-1">Bitcoin (BTC)</p>
              <p className="text-xl font-bold text-gray-900">$64,230.00</p>
              <p className="text-sm text-green-500">+2.4%</p>
            </div>
            <div>
              <p className="text-sm text-gray-500 mb-1">Ethereum (ETH)</p>
              <p className="text-xl font-bold text-gray-900">$3,450.00</p>
              <p className="text-sm text-green-500">+1.8%</p>
            </div>
            <div>
              <p className="text-sm text-gray-500 mb-1">Solana (SOL)</p>
              <p className="text-xl font-bold text-gray-900">$145.20</p>
              <p className="text-sm text-red-500">-0.5%</p>
            </div>
            <div>
              <p className="text-sm text-gray-500 mb-1">CryptoX (CRX)</p>
              <p className="text-xl font-bold text-gray-900">$1.20</p>
              <p className="text-sm text-green-500">+5.2%</p>
            </div>
          </div>
        </div>
        <Button variant="primary">Start Trading</Button>
      </div>
    </div>
  );
}
