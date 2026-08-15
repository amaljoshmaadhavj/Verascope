"use client";
import React from "react";
import { Settings, Shield, Bell, Key } from "lucide-react";

export default function SettingsPage() {
  return (
    <div className="min-h-screen bg-gray-50 py-10">
      <div className="container mx-auto px-4 md:px-6 max-w-6xl">
        <h1 className="text-3xl font-bold text-gray-900 mb-8">System Settings</h1>
        
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="col-span-1">
            <nav className="flex flex-col gap-2">
              <a href="#" className="flex items-center gap-3 px-4 py-3 bg-white text-emerald-600 rounded-lg shadow-sm border border-emerald-100 font-medium">
                <Settings size={18} />
                General
              </a>
              <a href="#" className="flex items-center gap-3 px-4 py-3 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors font-medium">
                <Shield size={18} />
                Security Rules
              </a>
              <a href="#" className="flex items-center gap-3 px-4 py-3 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors font-medium">
                <Bell size={18} />
                Notifications
              </a>
              <a href="#" className="flex items-center gap-3 px-4 py-3 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors font-medium">
                <Key size={18} />
                API Keys
              </a>
            </nav>
          </div>
          
          <div className="col-span-3">
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 mb-6">
              <h2 className="text-xl font-bold text-gray-900 mb-4">Liveness Thresholds</h2>
              <div className="space-y-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Minimum Confidence Score</label>
                  <input type="range" className="w-full accent-emerald-500" defaultValue="85" />
                  <div className="flex justify-between text-sm text-gray-500 mt-1">
                    <span>0%</span>
                    <span className="font-medium text-emerald-600">85%</span>
                    <span>100%</span>
                  </div>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Anomaly Graph Velocity Timeframe (seconds)</label>
                  <select className="w-full border border-gray-200 rounded-md px-3 py-2 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500">
                    <option>30 seconds</option>
                    <option selected>60 seconds</option>
                    <option>120 seconds</option>
                    <option>300 seconds</option>
                  </select>
                </div>
              </div>
            </div>
            
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
              <h2 className="text-xl font-bold text-gray-900 mb-4">System Actions</h2>
              <div className="flex gap-4">
                <button className="px-4 py-2 bg-emerald-600 text-white rounded-lg font-medium hover:bg-emerald-700 transition-colors">
                  Save Changes
                </button>
                <button className="px-4 py-2 border border-gray-200 text-gray-600 rounded-lg font-medium hover:bg-gray-50 transition-colors">
                  Reset to Defaults
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
