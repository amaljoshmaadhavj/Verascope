"use client";

import React, { useState, useEffect } from "react";
import { TrendingUp, TrendingDown } from "lucide-react";

interface CryptoData {
  id: string;
  name: string;
  symbol: string;
  price: number;
  change24h: number;
}

const mockData: CryptoData[] = [
  { id: "1", name: "Bitcoin", symbol: "BTC", price: 5432000, change24h: 2.4 },
  { id: "2", name: "Ethereum", symbol: "ETH", price: 285400, change24h: 1.2 },
  { id: "3", name: "Solana", symbol: "SOL", price: 12450, change24h: -0.8 },
  { id: "4", name: "Ripple", symbol: "XRP", price: 54.2, change24h: 5.6 },
  { id: "5", name: "Cardano", symbol: "ADA", price: 42.1, change24h: -1.1 },
];

export function PriceTicker() {
  const [data, setData] = useState<CryptoData[]>(mockData);

  // Simulate price changes for realism
  useEffect(() => {
    const interval = setInterval(() => {
      setData((prev) =>
        prev.map((coin) => ({
          ...coin,
          price: coin.price * (1 + (Math.random() - 0.5) * 0.001),
        }))
      );
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: price < 100 ? 2 : 0,
    }).format(price);
  };

  return (
    <div className="w-full overflow-hidden bg-white border-y border-gray-100 py-3">
      <div className="flex animate-ticker whitespace-nowrap gap-8 px-4">
        {/* Double the list for seamless marquee effect */}
        {[...data, ...data].map((coin, i) => (
          <div key={`${coin.id}-${i}`} className="flex items-center gap-3 min-w-[200px]">
            <span className="font-semibold text-gray-700">{coin.symbol}</span>
            <span className="text-gray-900 font-mono">{formatPrice(coin.price)}</span>
            <span
              className={`flex items-center text-sm font-medium ${
                coin.change24h >= 0 ? "text-green-500" : "text-primary"
              }`}
            >
              {coin.change24h >= 0 ? <TrendingUp size={14} className="mr-1" /> : <TrendingDown size={14} className="mr-1" />}
              {Math.abs(coin.change24h).toFixed(2)}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
