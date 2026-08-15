"use client";
import React from "react";
import { Button } from "../../components/ui/Button";

export default function LearnPage() {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="max-w-4xl mx-auto px-4 py-20 text-center">
        <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-6">CryptoX Academy</h1>
        <p className="text-xl text-gray-600 mb-8 max-w-2xl mx-auto">
          Your one-stop guide to all things crypto. Learn trading strategies, blockchain fundamentals, and security best practices.
        </p>
        <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100 max-w-3xl mx-auto mb-10 text-left">
          <h3 className="font-bold text-xl mb-4 border-b border-gray-100 pb-4">Latest Articles</h3>
          <ul className="space-y-4">
            <li className="flex items-center justify-between group cursor-pointer">
              <span className="text-gray-700 group-hover:text-accent transition-colors">What is a Blockchain? A Beginner's Guide</span>
              <span className="text-sm text-gray-400">5 min read</span>
            </li>
            <li className="flex items-center justify-between group cursor-pointer">
              <span className="text-gray-700 group-hover:text-accent transition-colors">How to Secure Your Crypto Wallet</span>
              <span className="text-sm text-gray-400">8 min read</span>
            </li>
            <li className="flex items-center justify-between group cursor-pointer">
              <span className="text-gray-700 group-hover:text-accent transition-colors">Understanding Zero-Knowledge Proofs</span>
              <span className="text-sm text-gray-400">12 min read</span>
            </li>
          </ul>
        </div>
        <Button variant="primary">Read More Articles</Button>
      </div>
    </div>
  );
}
