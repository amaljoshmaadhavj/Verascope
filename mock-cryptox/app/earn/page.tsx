"use client";
import React from "react";
import { Button } from "../../components/ui/Button";

export default function EarnPage() {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="max-w-4xl mx-auto px-4 py-20 text-center">
        <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-6">CryptoX Earn</h1>
        <p className="text-xl text-gray-600 mb-8 max-w-2xl mx-auto">
          Make your crypto work for you. Stake, lend, and earn up to 15% APY on your digital assets.
        </p>
        <div className="grid md:grid-cols-3 gap-6 mb-10 max-w-4xl mx-auto">
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 text-left">
            <h3 className="font-bold text-lg mb-2">Flexible Savings</h3>
            <p className="text-gray-500 text-sm mb-4">Earn daily interest with the flexibility to withdraw anytime.</p>
            <p className="text-accent font-bold">Up to 5% APY</p>
          </div>
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 text-left border-accent/20 ring-1 ring-accent/10">
            <h3 className="font-bold text-lg mb-2">Locked Staking</h3>
            <p className="text-gray-500 text-sm mb-4">Lock your assets for a fixed duration for higher yields.</p>
            <p className="text-accent font-bold">Up to 12% APY</p>
          </div>
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 text-left">
            <h3 className="font-bold text-lg mb-2">Launchpool</h3>
            <p className="text-gray-500 text-sm mb-4">Stake your CryptoX (CRX) to farm new project tokens.</p>
            <p className="text-accent font-bold">Variable Rewards</p>
          </div>
        </div>
        <Button variant="primary">Explore Yields</Button>
      </div>
    </div>
  );
}
