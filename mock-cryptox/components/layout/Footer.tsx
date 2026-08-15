"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { Hexagon } from "lucide-react";
import Link from "next/link";

export function Footer() {
  const pathname = usePathname();
  if (pathname?.startsWith("/bankx") || pathname === "/admin/rings/attack") return null;

  return (
    <footer className="bg-gray-50 border-t border-gray-200 mt-20">
      <div className="container mx-auto px-4 md:px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="col-span-1 md:col-span-1">
            <Link href="/" className="flex items-center gap-2 mb-4">
              <div className="w-6 h-6 rounded-md bg-accent flex items-center justify-center text-white">
                <Hexagon size={14} fill="currentColor" />
              </div>
              <span className="font-bold text-lg tracking-tight text-gray-900">
                Crypto<span className="text-accent">X</span>
              </span>
            </Link>
            <p className="text-sm text-gray-500 mb-6">
              India's simplest crypto exchange. Built for speed, security, and absolute privacy.
            </p>
          </div>
          
          <div>
            <h4 className="font-semibold text-gray-900 mb-4">Products</h4>
            <ul className="space-y-3 text-sm text-gray-600">
              <li><Link href="#" className="hover:text-accent">Spot Trading</Link></li>
              <li><Link href="#" className="hover:text-accent">Margin Trading</Link></li>
              <li><Link href="#" className="hover:text-accent">CryptoX Earn</Link></li>
            </ul>
          </div>
          
          <div>
            <h4 className="font-semibold text-gray-900 mb-4">Company</h4>
            <ul className="space-y-3 text-sm text-gray-600">
              <li><Link href="#" className="hover:text-accent">About Us</Link></li>
              <li><Link href="#" className="hover:text-accent">Careers</Link></li>
              <li><Link href="#" className="hover:text-accent">Press</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="font-semibold text-gray-900 mb-4">Support</h4>
            <ul className="space-y-3 text-sm text-gray-600">
              <li><Link href="#" className="hover:text-accent">Help Center</Link></li>
              <li><Link href="#" className="hover:text-accent">Fees</Link></li>
              <li><Link href="#" className="hover:text-accent">Security</Link></li>
            </ul>
          </div>
        </div>
        
        <div className="mt-12 pt-8 border-t border-gray-200 flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-xs text-gray-500">
            &copy; {new Date().getFullYear()} CryptoX Technologies. All rights reserved.
          </p>
          <div className="flex gap-4 text-xs text-gray-500">
            <Link href="#" className="hover:text-accent">Terms of Service</Link>
            <Link href="#" className="hover:text-accent">Privacy Policy</Link>
            <Link href="#" className="hover:text-accent">KYC/AML Policy</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
