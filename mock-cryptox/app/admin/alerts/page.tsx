"use client";
import React from "react";
import { AlertCircle, ShieldAlert, Activity } from "lucide-react";

export default function AlertsPage() {
  return (
    <div className="min-h-screen bg-gray-50 py-10">
      <div className="container mx-auto px-4 md:px-6 max-w-6xl">
        <h1 className="text-3xl font-bold text-gray-900 mb-8">Security Alerts</h1>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm flex items-start gap-4">
            <div className="bg-red-100 p-3 rounded-lg text-red-600">
              <ShieldAlert size={24} />
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500">Critical Threats</p>
              <p className="text-2xl font-bold text-gray-900">2</p>
            </div>
          </div>
          <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm flex items-start gap-4">
            <div className="bg-amber-100 p-3 rounded-lg text-amber-600">
              <AlertCircle size={24} />
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500">Warnings</p>
              <p className="text-2xl font-bold text-gray-900">14</p>
            </div>
          </div>
          <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm flex items-start gap-4">
            <div className="bg-emerald-100 p-3 rounded-lg text-emerald-600">
              <Activity size={24} />
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500">Resolved Today</p>
              <p className="text-2xl font-bold text-gray-900">128</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200 bg-gray-50/50">
            <h2 className="font-semibold text-gray-800">Recent Alerts Log</h2>
          </div>
          <div className="divide-y divide-gray-100">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="px-6 py-4 flex items-center justify-between hover:bg-gray-50 transition-colors">
                <div className="flex items-center gap-4">
                  <div className={`w-2 h-2 rounded-full ${i <= 2 ? 'bg-red-500' : 'bg-amber-500'}`}></div>
                  <div>
                    <p className="font-medium text-gray-900">{i <= 2 ? 'Multiple Liveness Failures' : 'Suspicious Device Signature'}</p>
                    <p className="text-sm text-gray-500">Detected anomalous patterns from region ASIA-SOUTH</p>
                  </div>
                </div>
                <div className="text-sm text-gray-400">
                  {i * 12} mins ago
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
