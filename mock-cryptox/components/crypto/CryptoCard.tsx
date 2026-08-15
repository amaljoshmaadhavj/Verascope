import React from "react";
import { Card } from "../ui/Card";
import { Badge } from "../ui/Badge";
import { ArrowRight } from "lucide-react";
import Link from "next/link";

interface CryptoCardProps {
  name: string;
  symbol: string;
  price: string;
  change: string;
  isPositive: boolean;
  icon: React.ReactNode;
}

export function CryptoCard({ name, symbol, price, change, isPositive, icon }: CryptoCardProps) {
  return (
    <Card className="hover:shadow-md transition-shadow group cursor-pointer">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-gray-50 flex items-center justify-center text-gray-700">
            {icon}
          </div>
          <div>
            <h3 className="font-bold text-gray-900">{name}</h3>
            <span className="text-sm text-gray-500 uppercase">{symbol}</span>
          </div>
        </div>
        <Badge variant={isPositive ? "success" : "error"}>{change}</Badge>
      </div>
      
      <div className="flex items-end justify-between mt-6">
        <div>
          <p className="text-sm text-gray-500 mb-1">Price</p>
          <p className="font-mono font-bold text-xl text-gray-900">{price}</p>
        </div>
        <Link href={`/trade/${symbol.toLowerCase()}`} className="w-8 h-8 rounded-full bg-gray-50 flex items-center justify-center text-accent group-hover:bg-accent group-hover:text-white transition-colors">
          <ArrowRight size={16} />
        </Link>
      </div>
    </Card>
  );
}
