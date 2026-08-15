"use client";
import React from "react";
import { Button } from "../../components/ui/Button";

export default function TradePage() {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="max-w-4xl mx-auto px-4 py-20 text-center">
        <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-6">Advanced Trading Terminal</h1>
        <p className="text-xl text-gray-600 mb-8 max-w-2xl mx-auto">
          Experience lightning-fast execution, deep liquidity, and professional-grade charting tools.
        </p>
        <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100 max-w-3xl mx-auto flex flex-col items-center justify-center h-64 mb-10">
          <p className="text-gray-500 mb-4">Trading interface will load here</p>
          <div className="w-full max-w-md bg-gray-100 rounded-lg h-2 mb-2"></div>
          <div className="w-full max-w-sm bg-gray-100 rounded-lg h-2 mb-2"></div>
          <div className="w-full max-w-lg bg-gray-100 rounded-lg h-2"></div>
        </div>
        <Button variant="primary">Launch Terminal</Button>
      </div>
    </div>
  );
}
