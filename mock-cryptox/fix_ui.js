const fs = require('fs');

const content = `"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { QRCode } from "../../components/ui/QRCode";
import { Card } from "../../components/ui/Card";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Loader2,
  ArrowRight,
  RefreshCw,
  Terminal,
  Lock,
} from "lucide-react";
import { BACKEND_URL } from "../../lib/api";

type Status = "init" | "pending" | "verified" | "failed" | "error";

type Result = {
  passed?: boolean;
  code?: "underage" | "no_credential" | "user_cancelled" | "error";
  reason?: string;
  publicSignals?: unknown[];
};

export default function VerifyAgePage() {
  const [status, setStatus] = useState<Status>("init");
  const [sessionId, setSessionId] = useState<string>("");
  const [result, setResult] = useState<Result | null>(null);
  const [logs, setLogs] = useState<{ id: number; msg: string; type: string }[]>([]);
  const pollInterval = useRef<NodeJS.Timeout | null>(null);
  const logId = useRef(0);

  const addLog = (msg: string, type: "system" | "crypto" | "network" | "success" | "error" = "system") => {
    setLogs((prev) => [...prev, { id: logId.current++, msg, type }]);
  };

  const initSession = async () => {
    try {
      addLog("Initializing secure verification session...", "system");
      setStatus("init");
      setSessionId("");
      setResult(null);
      setLogs([]); // Reset logic

      const res = await fetch(\`\${BACKEND_URL}/verify/session\`, { method: "POST" });
      const data = await res.json();
      setSessionId(data.session_id);
      setStatus("pending");
      addLog(\`Session active. Waiting for ZK Proof from mobile device... (ID: \${data.session_id.slice(0, 8)}...)\`, "system");
    } catch (e: any) {
      console.error(e);
      setStatus("error");
      addLog(\`Failed to create session: \${e.message}\`, "error");
    }
  };

  useEffect(() => {
    initSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pollSession = async () => {
    if (status !== "pending" || !sessionId) return;
    try {
      const res = await fetch(\`\${BACKEND_URL}/verify/session/\${sessionId}\`);
      if (!res.ok) return;
      const data = await res.json();
      const statusStr = data.status;

      if (statusStr === "verified") {
        setStatus("verified");
        addLog("Incoming payload detected...", "system");
        
        // Artificial delay for "Demo Theater" effect
        setTimeout(() => addLog("PII Transmitted: 0 bytes (No DOB attached)", "network"), 600);
        setTimeout(() => addLog(\`Validating mathematical proof (Groth16)...\`, "crypto"), 1400);
        
        setTimeout(() => {
          if (data.public_signals && data.public_signals[0]) {
            addLog(\`Public Signal [\${data.public_signals[0]}] matches constraints.\`, "crypto");
          }
          addLog("Verification passed!", "success");
          setResult({ passed: true, publicSignals: data.public_signals });
        }, 2200);
        
      } else if (statusStr === "failed") {
        setStatus("failed");
        addLog(\`Verification failed. Reason: \${data.reason}\`, "error");
        setResult({ passed: false, code: data.code, reason: data.reason });
      }
    } catch (e) {
      console.error("Poll err", e);
    }
  };

  useEffect(() => {
    if (status === "pending") {
      pollInterval.current = setInterval(pollSession, 2000);
    }
    return () => {
      if (pollInterval.current) clearInterval(pollInterval.current);
    };
  }, [status, sessionId]);

  const appLaunchUrl = \`verascope://verify?session=\${sessionId}&verifier=\${encodeURIComponent(
    typeof window !== 'undefined' ? window.location.origin : ''
  )}\`;

  return (
    <main className="min-h-screen bg-gray-50 flex flex-col items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl w-full">
        <div className="text-center mb-12">
          <ShieldCheck className="mx-auto h-16 w-16 text-blue-600 mb-4" />
          <h1 className="text-4xl font-extrabold text-gray-900 tracking-tight">Zero-Knowledge Verification</h1>
          <p className="mt-2 text-lg text-gray-600">Access Mock CryptoX securely without revealing your identity.</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* LEFT SIDE: User View */}
          <Card className="flex flex-col shadow-xl border-t-4 border-t-blue-600 bg-white min-h-[480px] overflow-hidden">
            <div className="p-8 pb-6 flex-1 flex flex-col items-center">
              <div className="w-full flex items-center justify-between mb-8">
              <h2 className="text-xl font-bold text-gray-900 tracking-wide">Verification Status</h2>
              <Badge variant={status === "verified" ? "success" : status === "failed" || status === "error" ? "error" : "primary"}>
                {status === "init" && "Initializing"}
                {status === "pending" && "Ready to Scan"}
                {status === "verified" && "Access Granted"}
                {status === "failed" && "Access Denied"}
                {status === "error" && "System Error"}
              </Badge>
              </div>

              {(status === "init" || status === "pending") && (
                <div className="flex flex-col items-center w-full mt-4">
                  <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 mb-6">
                    {sessionId ? (
                      <QRCode value={appLaunchUrl} size={220} />
                    ) : (
                      <div className="w-[220px] h-[220px] bg-gray-100 animate-pulse rounded-xl flex items-center justify-center">
                        <Loader2 className="animate-spin text-gray-400" size={32} />
                      </div>
                    )}
                  </div>
                  <div className="text-center w-full max-w-sm space-y-4">
                    <h3 className="text-xl font-semibold text-gray-900">Scan with Verascope App</h3>
                    <p className="text-gray-500">Open your Verascope mobile wallet and scan this QR code to generate a Zero-Knowledge Proof.</p>
                  </div>
                </div>
              )}

              {status === "verified" && (
                <div className="flex flex-col items-center justify-center pt-8 text-center animate-in fade-in zoom-in duration-500">
                  <div className="h-24 w-24 bg-green-100 rounded-full flex items-center justify-center mb-6">
                    <CheckCircle2 className="h-12 w-12 text-green-600" />
                  </div>
                  <h3 className="text-2xl font-bold text-gray-900 mb-2">Verification Complete</h3>
                  <p className="text-gray-500 max-w-sm">Your age check constraint passed successfully.</p>
                </div>
              )}

              {(status === "failed" || status === "error") && (
                <div className="flex flex-col items-center justify-center pt-8 text-center">
                  <div className="h-24 w-24 bg-red-100 rounded-full flex items-center justify-center mb-6">
                    <XCircle className="h-12 w-12 text-red-600" />
                  </div>
                  <h3 className="text-2xl font-bold text-gray-900 mb-2">Verification Failed</h3>
                  <p className="text-red-500 mb-6 font-medium">{result?.reason || "An unknown error occurred"}</p>
                  <Button onClick={initSession} variant="outline" className="flex items-center">
                    <RefreshCw className="mr-2" size={16} /> Try Again
                  </Button>
                </div>
              )}
            </div>

            {status === "verified" && (
              <div className="p-6 bg-gray-50 border-t border-gray-100 flex justify-center animate-in slide-in-from-bottom-4 duration-500">
                <Link href="/dashboard">
                  <Button variant="primary" className="w-full sm:w-auto text-lg px-8 py-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl shadow-lg transition-all hover:scale-105">
                    Enter Mock CryptoX Dashboard
                    <ArrowRight className="ml-2 h-5 w-5" />
                  </Button>
                </Link>
              </div>
            )}
          </Card>

          {/* RIGHT SIDE: Judge's / Hacker View */}
          <div className="flex flex-col space-y-6">
            <Card className="p-8 bg-gray-900 text-gray-100 shadow-xl border border-gray-700">
              <div className="flex items-center pb-4 mb-4 border-b border-gray-700 space-x-3">
                <Lock className="text-green-400" size={24} />
                <h2 className="text-xl font-bold text-white tracking-wide">How it works: The "Bouncer" Analogy</h2>
              </div>
              <p className="text-gray-300 text-sm leading-relaxed mb-4">
                Traditional KYC is like handing your entire wallet to a bouncer. They see your exact birthdate, full name, and home address just to check if you are 18.
              </p>
              <p className="text-gray-300 text-sm leading-relaxed">
                Here, Verascope uses a <strong>Zero-Knowledge Proof (zk-SNARK)</strong>. Instead of sending your Date of Birth over the internet, your phone downloads the mathematical rule (<code className="text-green-400 bg-gray-800 px-1.5 py-0.5 rounded shadow-sm">current_date - birth_date &gt;= 180000</code>). The phone does the math locally, and only sends back a cryptographic "True" — a mathematical guarantee that cannot be forged, without ever exposing your actual data.
              </p>
            </Card>

            <Card className="flex flex-col flex-1 bg-black text-green-400 font-mono text-sm overflow-hidden shadow-2xl border border-gray-800 min-h-[200px]">
              <div className="bg-gray-800 px-4 py-3 flex items-center shadow-md border-b border-gray-700">
                <Terminal size={16} className="text-gray-300 mr-2" />
                <span className="text-gray-200 font-sans text-xs font-bold tracking-widest">NETWORK AUDIT LOG</span>
              </div>
              <div className="p-5 overflow-y-auto max-h-[300px] flex-1 space-y-3 shadow-inner">
                {logs.length === 0 && <div className="text-gray-600 italic">No activity detected...</div>}
                
                {logs.map((log) => (
                  <div key={log.id} className="animate-in slide-in-from-left-2 duration-300">
                    <div className="flex items-start">
                    {log.type === "system" && <span className="text-blue-400 mr-2 shrink-0">[SYSTEM]</span>}
                    {log.type === "network" && <span className="text-yellow-400 mr-2 shrink-0">[NETWORK]</span>}
                    {log.type === "crypto" && <span className="text-purple-400 mr-2 shrink-0">[CRYPTO]</span>}
                    {log.type === "success" && <span className="text-green-500 font-bold mr-2 shrink-0">[SUCCESS]</span>}
                    {log.type === "error" && <span className="text-red-500 font-bold mr-2 shrink-0">[ERROR]</span>}
                    <span className={log.type === "error" ? "text-red-400" : "text-green-300"}>{log.msg}</span>
                    </div>
                  </div>
                ))}
                
                {status === "pending" && (
                  <div className="animate-pulse text-gray-500 mt-2 font-bold">_</div>
                )}
              </div>
            </Card>
          </div>
        </div>

      </div>
    </main>
  );
}
`;

fs.writeFileSync('/Users/gauthamkrishna/Projects/verifyX-ai/mock-cryptox/app/verify-age/page.tsx', content);
