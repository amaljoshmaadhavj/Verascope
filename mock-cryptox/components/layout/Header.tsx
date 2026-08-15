"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "../ui/Button";
import { Hexagon } from "lucide-react";

export function Header() {
  const pathname = usePathname();
  if (pathname?.startsWith("/bankx") || pathname === "/admin/rings/attack") return null;

  if (pathname?.startsWith("/admin")) {
    return (
      <header className="sticky top-0 z-50 w-full border-b border-gray-200 bg-white/80 backdrop-blur-md">
        <div className="container mx-auto px-4 md:px-6 h-16 flex items-center justify-between">
          <Link href="/admin/rings" className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-500 flex items-center justify-center text-white">
              <Hexagon size={20} fill="currentColor" />
            </div>
            <span className="font-bold text-xl tracking-tight text-gray-900">
              Admin <span className="text-emerald-500">SOC</span>
            </span>
          </Link>
          
          <nav className="hidden md:flex gap-8 items-center text-sm font-medium text-gray-600">
            <Link href="/admin/rings" className="hover:text-emerald-500 transition-colors">Dashboard</Link>
            <Link href="/admin/alerts" className="hover:text-emerald-500 transition-colors">Alerts</Link>
            <Link href="/admin/users" className="hover:text-emerald-500 transition-colors">Users</Link>
            <Link href="/admin/settings" className="hover:text-emerald-500 transition-colors">Settings</Link>
          </nav>
          
          <div className="flex items-center gap-3">
            <Button variant="secondary" className="hidden md:flex border-emerald-500 text-emerald-600 hover:bg-emerald-50">Log Out</Button>
          </div>
        </div>
      </header>
    );
  }

  return (
    <header className="sticky top-0 z-50 w-full border-b border-gray-200 bg-white/80 backdrop-blur-md">
      <div className="container mx-auto px-4 md:px-6 h-16 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-accent flex items-center justify-center text-white">
            <Hexagon size={20} fill="currentColor" />
          </div>
          <span className="font-bold text-xl tracking-tight text-gray-900">
            Crypto<span className="text-accent">X</span>
          </span>
        </Link>
        
        <nav className="hidden md:flex gap-6 items-center text-sm font-medium text-gray-600">
          <div className="relative group py-5">
            <Link href="/markets" className="hover:text-accent transition-colors">Markets</Link>
            <div className="absolute top-full left-0 w-48 bg-white border border-gray-100 rounded-lg shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 flex flex-col py-2 z-50">
              <Link href="/markets" className="px-4 py-2 hover:bg-gray-50 hover:text-accent">Top Gainers</Link>
              <Link href="/markets" className="px-4 py-2 hover:bg-gray-50 hover:text-accent">New Listings</Link>
              <Link href="/markets" className="px-4 py-2 hover:bg-gray-50 hover:text-accent">Market Cap</Link>
              <Link href="/markets" className="px-4 py-2 hover:bg-gray-50 hover:text-accent">Heatmap</Link>
            </div>
          </div>
          
          <div className="relative group py-5">
            <Link href="/trade" className="hover:text-accent transition-colors">Trade</Link>
            <div className="absolute top-full left-0 w-48 bg-white border border-gray-100 rounded-lg shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 flex flex-col py-2 z-50">
              <Link href="/trade" className="px-4 py-2 hover:bg-gray-50 hover:text-accent">Spot Trading</Link>
              <Link href="/trade" className="px-4 py-2 hover:bg-gray-50 hover:text-accent">Margin Trading</Link>
              <Link href="/trade" className="px-4 py-2 hover:bg-gray-50 hover:text-accent">Convert</Link>
              <Link href="/trade" className="px-4 py-2 hover:bg-gray-50 hover:text-accent">P2P Express</Link>
            </div>
          </div>
          
          <div className="relative group py-5">
            <Link href="/earn" className="hover:text-accent transition-colors">Earn</Link>
            <div className="absolute top-full left-0 w-48 bg-white border border-gray-100 rounded-lg shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 flex flex-col py-2 z-50">
              <Link href="/earn" className="px-4 py-2 hover:bg-gray-50 hover:text-accent">Staking</Link>
              <Link href="/earn" className="px-4 py-2 hover:bg-gray-50 hover:text-accent">Flexible Savings</Link>
              <Link href="/earn" className="px-4 py-2 hover:bg-gray-50 hover:text-accent">Launchpool</Link>
              <Link href="/earn" className="px-4 py-2 hover:bg-gray-50 hover:text-accent">Crypto Loans</Link>
            </div>
          </div>
          
          <div className="relative group py-5">
            <Link href="/learn" className="hover:text-accent transition-colors">Learn</Link>
            <div className="absolute top-full left-0 w-48 bg-white border border-gray-100 rounded-lg shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 flex flex-col py-2 z-50">
              <Link href="/learn" className="px-4 py-2 hover:bg-gray-50 hover:text-accent">Academy</Link>
              <Link href="/learn" className="px-4 py-2 hover:bg-gray-50 hover:text-accent">CryptoX Blog</Link>
              <Link href="/learn" className="px-4 py-2 hover:bg-gray-50 hover:text-accent">Research Reports</Link>
              <Link href="/learn" className="px-4 py-2 hover:bg-gray-50 hover:text-accent">Market Updates</Link>
            </div>
          </div>
        </nav>
        
        <div className="flex items-center gap-3">
          <Link href="/onboard">
            <Button variant="secondary" className="hidden md:flex">Log In</Button>
          </Link>
          <Link href="/onboard">
            <Button variant="primary">Create Account</Button>
          </Link>
        </div>
      </div>
    </header>
  );
}
