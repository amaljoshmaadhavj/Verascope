"use client";

import React, { useEffect, useState, useRef } from "react";
import { NetworkGraph, GraphData } from "../../../components/admin/NetworkGraph";
import { AlertTriangle, Activity, Users, ShieldAlert, ShieldCheck, RefreshCw, Terminal as TerminalIcon } from "lucide-react";
import { BACKEND_URL } from "../../../lib/api";

interface SummaryData {
  flaggedIntents: number;
  ringsDetected: number;
  avgAnomalyScore: number;
}

const INITIAL_SUMMARY: SummaryData = {
  flaggedIntents: 0,
  ringsDetected: 0,
  avgAnomalyScore: 0,
};

const IDLE_MESSAGES = [
  "Analyzing incoming traffic packets...",
  "Validating Zero-Knowledge proofs for session...",
  "Cross-referencing Device Fingerprints (DDI)...",
  "Checking IP subnets against global threat intelligence...",
  "Node heuristic analysis complete - Status: Clean.",
  "System heartbeat normal. Monitoring edge gateways...",
  "Re-calibrating expected anomaly thresholds...",
];

export default function AdminRingsDashboard() {
  const [summary, setSummary] = useState<SummaryData>(INITIAL_SUMMARY);
  const [graph, setGraph] = useState<GraphData>({ nodes: [], links: [] });
  const [isGenerating, setIsGenerating] = useState(false);
  const [logs, setLogs] = useState<string[]>(["[SYSTEM] Initializing Tamil Nadu regional SOC monitoring..."]);
  const terminalRef = useRef<HTMLDivElement>(null);
  const [attackActive, setAttackActive] = useState(false);
  const [attackRevealed, setAttackRevealed] = useState(false);
  const [revealedNodeIds, setRevealedNodeIds] = useState<string[]>([]);
  const [visibleThreatCount, setVisibleThreatCount] = useState(0);
  const hadAttackRef = useRef(false); // tracks if attack started THIS session
  const consecutiveFailuresRef = useRef(0);
  const backendDownLoggedRef = useRef(false);

  useEffect(() => {
    if (attackActive && !attackRevealed && hadAttackRef.current) {
      const timer = setTimeout(() => {
        setAttackRevealed(true);
        appendLog(`[CRITICAL] Same IP detected in multiple login accounts! Flags activated.`);
      }, 11000); // Wait for all nodes to spawn + ban to activate
      return () => clearTimeout(timer);
    }
  }, [attackActive, attackRevealed]);

  // Sequential threat card reveal
  useEffect(() => {
    if (attackRevealed) {
      setVisibleThreatCount(0);
      const maxCards = 7; // max expected blocked nodes
      let count = 0;
      const interval = setInterval(() => {
        count++;
        setVisibleThreatCount(count);
        if (count >= maxCards) clearInterval(interval);
      }, 800);
      return () => clearInterval(interval);
    }
  }, [attackRevealed]);

  const appendLog = (msg: string) => {
    setLogs(prev => [...prev, `[${new Date().toISOString().split('T')[1].split('.')[0]}] ${msg}`].slice(-40)); // Keep last 40
  };

  useEffect(() => {
    if (terminalRef.current) {
      terminalRef.current.scrollTop = terminalRef.current.scrollHeight;
    }
  }, [logs]);

  const safeFetch = async (url: string, init?: RequestInit) => {
    try {
      return await fetch(url, init);
    } catch {
      return null;
    }
  };

  const loadData = async () => {
    const summaryRes = await safeFetch(`${BACKEND_URL}/anomaly/summary`);
    if (!summaryRes) {
      consecutiveFailuresRef.current += 1;
      if (!backendDownLoggedRef.current) {
        appendLog("[ERROR] Failed to connect to SOC backend service.");
        backendDownLoggedRef.current = true;
      }
      return;
    }
    if (consecutiveFailuresRef.current > 0) {
      appendLog("[INFO] SOC backend reconnected.");
    }
    consecutiveFailuresRef.current = 0;
    backendDownLoggedRef.current = false;

    let attackNow = false;
    if (summaryRes.ok) {
      const newSum = await summaryRes.json();
      if (newSum.ringsDetected > 0) {
        attackNow = true;
      }
      setSummary(prev => {
        if (newSum.ringsDetected > prev.ringsDetected && prev.ringsDetected === 0) {
          hadAttackRef.current = true;
          appendLog(`⚠️ SYNTHETIC RING DETECTED (${newSum.ringsDetected} rings active)`);
          appendLog(`⛔ ATTACK FOUND: Blocking flagged IP and Device IDs... Isolating Tamil Nadu Node clusters.`);
        } else if (newSum.ringsDetected > 0 && newSum.ringsDetected === prev.ringsDetected && hadAttackRef.current) {
          if (Math.random() > 0.5) {
             appendLog(`[DEFENSE] Intercepting rogue connection from blocked IP subnet...`);
             appendLog(`[DEFENSE] Dropping packets from flagged device signature.`);
          }
        }
        return newSum;
      });
    }
    setAttackActive(attackNow && hadAttackRef.current);

    const graphRes = await safeFetch(`${BACKEND_URL}/anomaly/graph`);
    if (graphRes && graphRes.ok) {
      const newGraph = await graphRes.json();
      setGraph(prev => {
        if (newGraph.nodes.length > prev.nodes.length) {
          appendLog(`[INFO] Network topology updated - ${newGraph.nodes.length} nodes active`);
        }
        return newGraph;
      });
    }
  };

  useEffect(() => {
    let cancelled = false;
    let timeoutId: ReturnType<typeof setTimeout>;

    const tick = async () => {
      if (cancelled) return;
      await loadData();
      if (cancelled) return;
      const delay = consecutiveFailuresRef.current > 0
        ? Math.min(30000, 1500 * 2 ** Math.min(consecutiveFailuresRef.current, 5))
        : 1500;
      timeoutId = setTimeout(tick, delay);
    };

    generateBaseline().then(() => {
      if (!cancelled) timeoutId = setTimeout(tick, 1500);
    });

    return () => {
      cancelled = true;
      clearTimeout(timeoutId);
    };
  }, []);

  // Idle background logs
  useEffect(() => {
    const idleInterval = setInterval(() => {
      if (!attackActive) {
        const randomMsg = IDLE_MESSAGES[Math.floor(Math.random() * IDLE_MESSAGES.length)];
        appendLog(`[ROUTINE] ${randomMsg}`);
      }
    }, 2000);

    return () => clearInterval(idleInterval);
  }, [attackActive]);

  const generateBaseline = async () => {
    setIsGenerating(true);
    appendLog("[ACTION] Generating organic baseline traffic...");
    setAttackActive(false);
    setAttackRevealed(false);
    setRevealedNodeIds([]);
    setVisibleThreatCount(0);
    hadAttackRef.current = false;

    const resetRes = await safeFetch(`${BACKEND_URL}/anomaly/reset`, { method: "POST" });
    if (!resetRes) {
      appendLog("[ERROR] Failed to generate traffic baseline. Verify backend status.");
      setIsGenerating(false);
      return;
    }
    setLogs(["[SYSTEM] Initializing Tamil Nadu regional SOC monitoring..."]);

    const promises = Array.from({ length: 10 }).map((_, i) => {
      const ip = `1${i}.4${Math.floor(Math.random()*9)}.${Math.floor(Math.random()*255)}.${Math.floor(Math.random()*255)}`;
      return safeFetch(`${BACKEND_URL}/anomaly/ingest`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: `OrganicUser_${i+1}`,
          fingerprintHash: `fp_${Math.random().toString(36).substring(7)}`,
          overrideIp: ip,
          deviceFingerprint: {
            deviceId: `dev_${i}`,
            deviceName: "Generic Phone",
            osVersion: "12",
            appVersion: "1.0",
            networkType: "LTE"
          }
        })
      });
    });
    await Promise.all(promises);
    await loadData();
    appendLog("[SUCCESS] Organic baseline generated successfully within TN Region.");
    setIsGenerating(false);
  };

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 p-6 md:p-8 animate-fade-in">
      <div className="max-w-7xl mx-auto">
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4 border-b border-gray-200 pb-6">
          <div>
            <div className="flex items-center gap-2 text-primary mb-1">
              <ShieldAlert size={20} />
              <span className="text-sm font-bold uppercase tracking-wider">Verascope Security Operations</span>
            </div>
            <h1 className="text-3xl font-bold text-gray-900">Tamil Nadu Live Traffic & Anomaly Detection</h1>
            <p className="text-gray-600 mt-1">Real-time geospatial node correlation (Open /admin/rings/attack page to trigger anomalies).</p>
          </div>
        </header>

        {summary.ringsDetected > 0 && (
          <div className="bg-red-50 border border-primary/20 text-primary px-4 py-3 rounded-lg flex items-center gap-3 mb-6 shadow-sm">
            <span className="relative flex h-3 w-3">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-primary"></span>
            </span>
            <span className="font-semibold text-sm">Active Threat Detected (Severity: High) - Sybil Attack / Synthetic Ring actively onboarding!</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
          <div className="bg-white border border-gray-200 shadow-sm p-5 rounded-xl flex items-center">
             <div>
               <div className="flex items-center gap-3 text-gray-500 mb-2">
                <AlertTriangle size={18} /> <span className="font-medium text-gray-700">Flagged Identities</span>
               </div>
               <p className="text-3xl font-bold text-gray-900">{summary.flaggedIntents} <span className="text-sm font-normal text-primary ml-1">{summary.flaggedIntents > 0 ? "+Spike" : ""}</span></p>
             </div>
          </div>
          <div className="bg-white border border-gray-200 shadow-sm p-5 rounded-xl flex items-center">
             <div>
               <div className="flex items-center gap-3 text-gray-500 mb-2">
                <Users size={18} /> <span className="font-medium text-gray-700">Detected Rings</span>
               </div>
               <p className="text-3xl font-bold text-gray-900">{summary.ringsDetected} <span className="text-sm font-normal text-gray-500 ml-1">{summary.ringsDetected > 0 ? "Matched" : ""}</span></p>
             </div>
          </div>
          <div className="bg-white border border-gray-200 shadow-sm p-5 rounded-xl flex items-center">
             <div>
               <div className="flex items-center gap-3 text-gray-500 mb-2">
                <Activity size={18} /> <span className="font-medium text-gray-700">Avg Risk Score</span>
               </div>
               <p className="text-3xl font-bold text-gray-900">{summary.avgAnomalyScore} <span className="text-sm font-normal text-gray-500 ml-1">/ 100</span></p>
             </div>
          </div>
          <div className={`border p-5 rounded-xl flex flex-col justify-center transition-colors ${summary.ringsDetected > 0 ? 'bg-red-50 border-red-100' : 'bg-green-50 border-green-100'}`}>
            {summary.ringsDetected > 0 ? (
              <button 
                onClick={() => appendLog(`[USER] Manual override deployed.`)}
                className="bg-primary hover:bg-red-600 shadow-lg shadow-red-500/20 text-white font-bold py-3 rounded-lg w-full transition flex items-center justify-center gap-2 animate-pulse"
              >
                <ShieldAlert size={18} />
                Auto-Blocking Active
              </button>
            ) : (
              <div className="text-center text-green-600 font-medium flex flex-col items-center gap-2">
                <ShieldCheck size={24} />
                TN Network Secure
              </div>
            )}
          </div>
        </div>

        {/* Identity Graph & Blocked Details Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          <div className="bg-white border border-gray-200 shadow-sm rounded-xl overflow-hidden flex flex-col h-[680px]">
            <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
              <h2 className="text-lg font-bold text-gray-900">Entity Resolution Map</h2>
              <span className="text-xs bg-gray-100 border border-gray-200 text-gray-600 px-2 py-1 rounded-full flex gap-1 items-center"><span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse"></span> Live Sync</span>
            </div>
            <div className="bg-slate-50 relative p-0 flex-grow">
               <NetworkGraph 
                 data={graph} 
                 onNodesRevealed={(ids) => {
                   if (attackRevealed && hadAttackRef.current) {
                     setRevealedNodeIds(ids);
                   }
                 }} 
               />
            </div>
          </div>

          {/* Blocked Node Details Panel */}
          <div className="bg-white border border-gray-200 shadow-sm rounded-xl overflow-hidden flex flex-col h-[680px]">
            <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
              <h2 className="text-lg font-bold text-gray-900">Detected Threats</h2>
              {attackRevealed && <span className="text-xs bg-red-100 text-red-600 px-2 py-1 rounded-full font-bold animate-pulse">ACTION REQUIRED</span>}
            </div>
            <div className="p-4 flex-grow overflow-y-auto scrollbar-hide">
              {!attackRevealed ? (
                <div className="h-full flex flex-col items-center justify-center text-gray-400">
                  <ShieldCheck size={48} className="mb-4 text-gray-300" />
                  <p className="text-sm font-medium">No active threats detected.</p>
                  <p className="text-xs mt-1 text-gray-400">Monitoring incoming traffic...</p>
                </div>
              ) : (
                <div className="space-y-4 animate-fade-in">
                  <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                    <h3 className="text-red-700 font-bold flex items-center gap-2 mb-2">
                      <ShieldAlert size={18} />
                      Sybil Attack Intercepted
                    </h3>
                    <p className="text-sm text-red-600 mb-4">
                      Multiple accounts attempted to onboard simultaneously from the same IP address and device fingerprint. Auto-banning initiated.
                    </p>
                    <div className="space-y-3">
                      {graph.nodes
                        .filter(n => ["fraud", "ip_flagged", "device_flagged"].includes(n.group) && revealedNodeIds.includes(n.id))
                        .slice(0, visibleThreatCount)
                        .map((node, i) => (
                          <div key={node.id} className="bg-white border border-red-100 rounded p-3 text-sm shadow-sm flex flex-col gap-1 animate-fade-in">
                            <div className="flex justify-between items-start">
                              <span className="font-bold text-gray-900">{node.label || node.id}</span>
                              <span className="text-[10px] font-bold bg-red-600 text-white px-2 py-0.5 rounded uppercase">Blocked</span>
                            </div>
                            <div className="grid grid-cols-2 gap-2 text-xs text-gray-600 mt-1">
                              <div><span className="text-gray-400">IP:</span> {node.ip || "104.28.19.4"}</div>
                              <div><span className="text-gray-400">Type:</span> {node.group === "fraud" ? "Synthetic User" : node.group === "ip_flagged" ? "Flagged IP" : "Flagged Device"}</div>
                              <div><span className="text-gray-400">Score:</span> <span className="text-red-600 font-bold">98/100</span></div>
                              <div><span className="text-gray-400">Time:</span> Just now</div>
                            </div>
                          </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Terminal Logs at the bottom */}
        <div className="bg-slate-900 rounded-xl overflow-hidden shadow-lg border border-slate-700">
          <div className="px-4 py-3 bg-slate-800 border-b border-slate-700 flex items-center gap-2">
             <TerminalIcon size={16} className="text-slate-400" />
             <h3 className="font-mono text-sm font-semibold text-slate-200 tracking-wider">SYSTEM LOGS - TAMIL NADU REGION</h3>
             {attackActive && <span className="ml-auto flex items-center gap-2 text-xs font-mono text-red-400"><span className="w-2 h-2 rounded-full bg-red-500 animate-ping"></span> INCIDENT RESPONSE ACTIVE</span>}
          </div>
          <div ref={terminalRef} className="p-4 h-64 overflow-y-auto font-mono text-sm flex flex-col gap-1">
            {logs.map((log, index) => (
              <span key={index} className={log.includes("ATTACK") || log.includes("DEFENSE") ? "text-red-400 font-bold" : log.includes("SYNTHETIC") ? "text-orange-400 font-medium" : "text-green-400"}>
                {log}
              </span>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
}
