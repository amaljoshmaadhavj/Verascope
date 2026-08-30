"use client";

import React, { useState, useEffect, useRef } from "react";
import { ShieldCheck, CheckCircle2, Loader2, ArrowRight, Fingerprint, XCircle, Lock } from "lucide-react";
import Link from "next/link";
import { QRCode } from "../../../components/ui/QRCode";

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "http://127.0.0.1:8000";

type VerificationStatus = "init" | "pending" | "verified" | "failed" | "error";

const NGROK_HEADERS = { "ngrok-skip-browser-warning": "true" } as Record<string, string>;

export default function BankXVerifyPage() {
  const [sessionId, setSessionId] = useState<string>("");
  const [status, setStatus] = useState<VerificationStatus>("init");
  const [errorMsg, setErrorMsg] = useState("");

  const pollInterval = useRef<ReturnType<typeof setInterval> | null>(null);
  const handledRef = useRef(false);

  const initSession = async () => {
    try {
      handledRef.current = false;
      setStatus("init");
      setSessionId("");
      setErrorMsg("");

      const res = await fetch(`/api/verify-session/create`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...NGROK_HEADERS },
        body: JSON.stringify({ verifier: "bankx", require: "age>=18" }),
      });
      const data = await res.json();
      if (!res.ok || !data.sessionId) {
        throw new Error(data.detail || data.error || "Failed to retrieve sessionId from backend");
      }
      setSessionId(data.sessionId);
      setStatus("pending");
    } catch (e: any) {
      console.error(e);
      setStatus("error");
      setErrorMsg(e.message || "Failed to connect to verification server.");
    }
  };

  useEffect(() => {
    initSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pollSession = async () => {
    if (handledRef.current || status !== "pending" || !sessionId) return;
    try {
      const res = await fetch(`/api/verify-session/${sessionId}/status`, {
        headers: NGROK_HEADERS,
      });
      if (!res.ok) return;
      const data = await res.json();
      const statusStr = data.status;

      if (statusStr === "verified") {
        handledRef.current = true;
        setStatus("verified");
      } else if (statusStr === "failed") {
        handledRef.current = true;
        setStatus("failed");
        setErrorMsg(data.result?.reason || "Verification was rejected by the device.");
      }
    } catch (e) {
      console.error("Poll err", e);
    }
  };

  useEffect(() => {
    if (status === "pending") {
      pollInterval.current = setInterval(pollSession, 1500);
    }
    return () => {
      if (pollInterval.current) clearInterval(pollInterval.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, sessionId]);

  const appLaunchUrl = sessionId
    ? `verascope://verify?session=${sessionId}&verifier=${encodeURIComponent(BACKEND_URL)}`
    : "";

  return (
    <section className="container mx-auto px-6 py-20 flex flex-col items-center justify-center animate-fade-in flex-1">
      <div className="w-full max-w-md relative">
        {/* Decorative accent behind the card */}
        <div className="absolute -inset-1 rounded-3xl blur-xl opacity-30 -z-10" style={{ background: "linear-gradient(45deg, var(--bankx-primary), transparent)" }}></div>
        
        <div className="bankx-card relative overflow-hidden flex flex-col items-center min-h-[500px] justify-center" style={{ borderColor: "rgba(30,35,41,0.05)" }}>
          
          {status === "init" && (
            <div className="flex flex-col items-center text-center">
              <Loader2 size={48} className="animate-spin mb-6" style={{ color: "var(--bankx-primary)" }} />
              <h2 className="text-2xl font-extrabold mb-2">Generating Secure Session...</h2>
              <p className="text-sm" style={{ color: "var(--bankx-text-muted)" }}>Establishing end-to-end encrypted connection with Verascope servers.</p>
            </div>
          )}

          {status === "pending" && (
            <div className="flex flex-col items-center w-full animate-fade-in">
              <div className="mb-6 w-16 h-16 rounded-full flex items-center justify-center shadow-inner-glow" style={{ backgroundColor: "var(--bankx-bg-page)", color: "var(--bankx-tertiary)" }}>
                <Fingerprint size={32} />
              </div>
              <h2 className="text-2xl font-extrabold mb-2 text-center">Scan to Verify</h2>
              <p className="text-center mb-8 text-sm" style={{ color: "var(--bankx-text-muted)" }}>
                Open your Verascope mobile app to prove your identity.
              </p>
              
              <div className="mb-6 relative p-4 bg-white rounded-xl shadow-inner-glow">
                <QRCode value={appLaunchUrl} size={220} />
                <div className="absolute inset-0 border-4 rounded-xl animate-pulse opacity-40 pointer-events-none" style={{ borderColor: "var(--bankx-primary)" }}></div>
              </div>
              
              <div className="flex items-center font-bold text-sm" style={{ color: "var(--bankx-tertiary)" }}>
                <Loader2 size={18} className="animate-spin mr-2" />
                Waiting for verification...
              </div>
              <p className="text-xs mt-3 font-mono opacity-60">Session ID: {sessionId.slice(0, 10)}...</p>
              
              <div className="mt-8 flex items-center gap-2 text-xs font-bold uppercase tracking-wider" style={{ color: "var(--bankx-text-muted)" }}>
                <ShieldCheck size={16} style={{ color: "var(--bankx-success)" }} /> Verified securely on-device
              </div>

              {/* Dev Only Override */}
              <button 
                className="mt-6 text-xs underline font-medium hover:opacity-80 transition-opacity" 
                style={{ color: "var(--bankx-text-muted)" }}
                onClick={() => setStatus("verified")}
              >
                [Dev: Force Verify Success]
              </button>
            </div>
          )}

          {status === "verified" && (
            <div className="flex flex-col items-center py-8 animate-fade-in">
              <div className="w-28 h-28 rounded-full flex items-center justify-center mb-8 shadow-inner-glow" style={{ backgroundColor: "var(--bankx-success-bg)", color: "var(--bankx-success)" }}>
                <CheckCircle2 size={56} />
              </div>
              <h2 className="text-3xl font-extrabold mb-4 text-center">Account Active!</h2>
              <p className="text-center mb-10 text-lg leading-relaxed" style={{ color: "var(--bankx-text-muted)" }}>
                Your Verascope Zero-Knowledge proof was cryptographically verified. Your new BankX checking account is ready to use.
              </p>
              <Link href="/dashboard" className="w-full">
                <button className="bankx-btn-primary w-full flex items-center justify-center py-4 text-lg font-bold">
                  Go to Dashboard <ArrowRight size={20} className="ml-2" />
                </button>
              </Link>
            </div>
          )}

          {(status === "failed" || status === "error") && (
            <div className="flex flex-col items-center py-8 animate-fade-in">
              <div className="w-28 h-28 rounded-full flex items-center justify-center mb-8 shadow-inner-glow bg-red-100 text-red-600">
                <XCircle size={56} />
              </div>
              <h2 className="text-3xl font-extrabold mb-4 text-center">Verification Failed</h2>
              <p className="text-center mb-10 text-base leading-relaxed" style={{ color: "var(--bankx-text-muted)" }}>
                {errorMsg || "Your request timed out or was rejected due to insufficient credentials."}
              </p>
              <button 
                className="bankx-btn-primary w-full flex items-center justify-center py-4 text-lg font-bold"
                onClick={initSession}
              >
                Try Again
              </button>
              <Link href="/bankx">
                <button className="mt-4 text-sm font-medium hover:underline" style={{ color: "var(--bankx-text-muted)" }}>
                  Return to Home
                </button>
              </Link>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}