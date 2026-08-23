"use client";

import React, { useState } from "react";
import { Zap, Play, CheckCircle } from "lucide-react";
import { BACKEND_URL } from "../../../../lib/api";

export default function AttackDashboard() {
  const [isAttacking, setIsAttacking] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [attackStatus, setAttackStatus] = useState<string | null>(null);

  const resetBaseline = async () => {
    setIsResetting(true);
    setAttackStatus("Resetting baseline...");
    try {
      await fetch(`${BACKEND_URL}/anomaly/reset`, { method: "POST" });
      setAttackStatus("Baseline reset successfully.");
    } catch (e) {
      setAttackStatus("Failed to reset baseline.");
    } finally {
      setIsResetting(false);
    }
  };

  const simulateAttack = async () => {
    setIsAttacking(true);
    setAttackStatus("Initiating synthetic identity swarm...");
    try {
      const attackIp = "104.28.19.4";
      const attackFpHash = "a83f9c109";
      
      const fireBot = async (idx: number) => {
        await fetch(`${BACKEND_URL}/anomaly/ingest`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId: `Attacker_Node_${idx}`,
            fingerprintHash: attackFpHash,
            overrideIp: attackIp,
            deviceFingerprint: {
              deviceId: "evil_dev_1",
              deviceName: "GhostPhone",
              osVersion: "Unknown",
              appVersion: "1.0",
              networkType: "VPN"
            }
          })
        });
      };

      setAttackStatus("Spawning 5 coordinated Sybil nodes...");
      for (let id = 1; id <= 5; id++) {
        setAttackStatus(`Deploying Sybil node ${id}/5...`);
        await fireBot(id);
        if (id < 5) await new Promise(r => setTimeout(r, 1000));
      }
      setAttackStatus("Attack sequence complete. 5 synthetic identities deployed.");
    } catch (e) {
      setAttackStatus("Attack failed to execute.");
    } finally {
      setIsAttacking(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
      <div className="bg-white max-w-lg w-full rounded-2xl shadow-xl border border-gray-200 p-8 text-center">
        <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-6 shadow-inner">
          <Zap size={32} />
        </div>
        <h1 className="text-3xl font-bold font-sans text-gray-900 mb-2">Threat Simulator</h1>
        <p className="text-gray-500 mb-8">
          This dashboard allows you to inject synthetic nodes into the Verascope system. 
          Use this to test the SOC dashboard's anomaly detection capabilities in real-time.
        </p>

        <div className="space-y-4">
          <button 
            onClick={simulateAttack}
            disabled={isAttacking || isResetting}
            className={`w-full py-4 rounded-xl text-lg font-bold flex justify-center items-center gap-3 transition-all ${
              isAttacking || isResetting
                ? "bg-gray-200 text-gray-400 cursor-not-allowed" 
                : "bg-red-600 hover:bg-red-700 text-white shadow-lg hover:shadow-red-500/30"
            }`}
          >
            {isAttacking ? (
               <Play className="animate-spin" size={24} />
            ) : (
               <Zap size={24} className="group-hover:animate-pulse" />
            )}
            {isAttacking ? "Simulating Attack..." : "Launch Sybil Attack"}
          </button>

          <button 
            onClick={resetBaseline}
            disabled={isAttacking || isResetting}
            className={`w-full py-3 rounded-xl text-md font-bold flex justify-center items-center gap-2 transition-all ${
              isAttacking || isResetting
                ? "bg-gray-100 text-gray-400 cursor-not-allowed border border-gray-200" 
                : "bg-white hover:bg-gray-50 text-gray-700 border border-gray-300 shadow-sm"
            }`}
          >
            {isResetting ? "Resetting..." : "Reset System Baseline"}
          </button>
        </div>

        {attackStatus && (
          <div className="mt-6 p-4 bg-gray-100 text-gray-700 rounded-lg text-sm text-left font-mono border border-gray-200 flex items-center gap-3">
             <CheckCircle size={16} className="text-green-500 flex-shrink-0" />
             <span>{attackStatus}</span>
          </div>
        )}
      </div>
    </div>
  );
}